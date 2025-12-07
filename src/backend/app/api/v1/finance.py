"""
Finance endpoints
- CRUD transactions
- AI analysis
- Excel export/import
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime

from ...database import get_db
from ...models.umkm import UMKM
from ...models.finance import Transaction
from ...schemas.finance import TransactionCreate, TransactionUpdate, TransactionResponse
from ...schemas.ai import FinanceAnalysisResponse
from ...api.deps import get_current_tenant
from ...services.groq_service import groq_service
from loguru import logger

router = APIRouter(prefix="/finance")


@router.get("/transactions", response_model=List[TransactionResponse])
async def get_transactions(
    skip: int = 0,
    limit: int = 100,
    type: Optional[str] = None,
    category: Optional[str] = None,
    tenant: UMKM = Depends(get_current_tenant),
    db: Session = Depends(get_db)
):
    """
    Get all transactions dengan filter
    """
    query = db.query(Transaction).filter(
        Transaction.tenant_id == tenant.tenant_id
    )
    
    if type:
        query = query.filter(Transaction.type == type)
    
    if category:
        query = query.filter(Transaction.category == category)
    
    transactions = query.order_by(Transaction.date.desc()).offset(skip).limit(limit).all()
    
    return transactions


@router.post("/transactions", response_model=TransactionResponse, status_code=status.HTTP_201_CREATED)
async def create_transaction(
    transaction: TransactionCreate,
    tenant: UMKM = Depends(get_current_tenant),
    db: Session = Depends(get_db)
):
    """
    Create new transaction
    """
    db_transaction = Transaction(
        tenant_id=tenant.tenant_id,
        **transaction.dict()
    )
    
    db.add(db_transaction)
    db.commit()
    db.refresh(db_transaction)
    
    logger.info(f"Transaction created: {transaction.type} Rp{transaction.amount:,} for {tenant.business_name}")
    
    return db_transaction


@router.get("/transactions/{transaction_id}", response_model=TransactionResponse)
async def get_transaction(
    transaction_id: int,
    tenant: UMKM = Depends(get_current_tenant),
    db: Session = Depends(get_db)
):
    """
    Get single transaction
    """
    transaction = db.query(Transaction).filter(
        Transaction.id == transaction_id,
        Transaction.tenant_id == tenant.tenant_id
    ).first()
    
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
    
    return transaction


@router.put("/transactions/{transaction_id}", response_model=TransactionResponse)
async def update_transaction(
    transaction_id: int,
    transaction_update: TransactionUpdate,
    tenant: UMKM = Depends(get_current_tenant),
    db: Session = Depends(get_db)
):
    """
    Update transaction
    """
    db_transaction = db.query(Transaction).filter(
        Transaction.id == transaction_id,
        Transaction.tenant_id == tenant.tenant_id
    ).first()
    
    if not db_transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
    
    # Update fields
    update_data = transaction_update.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_transaction, field, value)
    
    db.commit()
    db.refresh(db_transaction)
    
    logger.info(f"Transaction updated: ID {transaction_id}")
    
    return db_transaction


@router.delete("/transactions/{transaction_id}")
async def delete_transaction(
    transaction_id: int,
    tenant: UMKM = Depends(get_current_tenant),
    db: Session = Depends(get_db)
):
    """
    Delete transaction
    """
    db_transaction = db.query(Transaction).filter(
        Transaction.id == transaction_id,
        Transaction.tenant_id == tenant.tenant_id
    ).first()
    
    if not db_transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
    
    db.delete(db_transaction)
    db.commit()
    
    logger.info(f"Transaction deleted: ID {transaction_id}")
    
    return {"success": True, "message": "Transaction deleted"}


@router.get("/analysis")
async def get_finance_analysis(
    tenant: UMKM = Depends(get_current_tenant),
    db: Session = Depends(get_db)
):
    """
    Get basic finance analysis (without AI)
    """
    transactions = db.query(Transaction).filter(
        Transaction.tenant_id == tenant.tenant_id
    ).all()
    
    if not transactions:
        return {
            "success": True,
            "data": {
                "total_income": 0,
                "total_expense": 0,
                "profit": 0,
                "transaction_count": 0
            }
        }
    
    total_income = sum(t.amount for t in transactions if t.type == "pemasukan")
    total_expense = sum(t.amount for t in transactions if t.type == "pengeluaran")
    
    # Category breakdown
    categories = {}
    for t in transactions:
        if t.type == "pengeluaran":
            cat = t.category or "Lainnya"
            categories[cat] = categories.get(cat, 0) + t.amount
    
    return {
        "success": True,
        "data": {
            "total_income": total_income,
            "total_expense": total_expense,
            "profit": total_income - total_expense,
            "transaction_count": len(transactions),
            "income_count": sum(1 for t in transactions if t.type == "pemasukan"),
            "expense_count": sum(1 for t in transactions if t.type == "pengeluaran"),
            "categories": categories
        }
    }


@router.get("/ai-analysis", response_model=FinanceAnalysisResponse)
async def get_ai_finance_analysis(
    tenant: UMKM = Depends(get_current_tenant),
    db: Session = Depends(get_db)
):
    """
    Get AI-powered finance analysis dengan Groq
    """
    if not groq_service.is_available():
        raise HTTPException(
            status_code=503,
            detail="AI service tidak tersedia. Pastikan GROQ_API_KEY sudah diset."
        )
    
    transactions = db.query(Transaction).filter(
        Transaction.tenant_id == tenant.tenant_id
    ).all()
    
    if not transactions:
        raise HTTPException(
            status_code=400,
            detail="Belum ada data transaksi untuk dianalisis"
        )
    
    # Convert to dict for AI
    trans_data = [
        {
            "date": t.date.isoformat(),
            "type": t.type,
            "category": t.category,
            "amount": t.amount
        }
        for t in transactions
    ]
    
    # Get AI analysis
    analysis = await groq_service.analyze_finance(
        transactions=trans_data,
        business_type=tenant.business_type or "umum"
    )
    
    return {
        "success": True,
        "data": analysis,
        "powered_by": "Groq AI"
    }


@router.get("/categories")
async def get_categories(
    tenant: UMKM = Depends(get_current_tenant),
    db: Session = Depends(get_db)
):
    """
    Get unique categories used
    """
    categories = db.query(Transaction.category).filter(
        Transaction.tenant_id == tenant.tenant_id,
        Transaction.category.isnot(None)
    ).distinct().all()
    
    category_list = [c[0] for c in categories if c[0]]
    
    return {
        "success": True,
        "categories": category_list
    }
