"""
Dashboard endpoints
- Overview stats
- Recent activities
"""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from datetime import datetime, timedelta

from ...database import get_db
from ...models.umkm import UMKM
from ...models.finance import Transaction
from ...models.inventory import InventoryItem
from ...api.deps import get_current_tenant

router = APIRouter(prefix="/dashboard")


@router.get("")
async def get_dashboard(
    tenant: UMKM = Depends(get_current_tenant),
    db: Session = Depends(get_db)
):
    """
    Get dashboard overview
    - Finance summary
    - Inventory summary
    - Recent transactions
    - Low stock alerts
    """
    
    # Finance summary
    transactions = db.query(Transaction).filter(
        Transaction.tenant_id == tenant.tenant_id
    ).all()
    
    total_income = sum(t.amount for t in transactions if t.type == "pemasukan")
    total_expense = sum(t.amount for t in transactions if t.type == "pengeluaran")
    profit = total_income - total_expense
    
    # This month
    now = datetime.utcnow()
    first_day = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    
    month_transactions = [t for t in transactions if t.date >= first_day]
    month_income = sum(t.amount for t in month_transactions if t.type == "pemasukan")
    month_expense = sum(t.amount for t in month_transactions if t.type == "pengeluaran")
    
    # Inventory summary
    items = db.query(InventoryItem).filter(
        InventoryItem.tenant_id == tenant.tenant_id
    ).all()
    
    total_items = len(items)
    low_stock_items = [i for i in items if i.current_stock <= i.minimum_stock]
    
    # Recent transactions (last 10)
    recent_transactions = db.query(Transaction).filter(
        Transaction.tenant_id == tenant.tenant_id
    ).order_by(desc(Transaction.date)).limit(10).all()
    
    return {
        "success": True,
        "data": {
            "umkm": {
                "name": tenant.business_name,
                "type": tenant.business_type,
                "tenant_id": tenant.tenant_id
            },
            "finance": {
                "total_income": total_income,
                "total_expense": total_expense,
                "profit": profit,
                "month_income": month_income,
                "month_expense": month_expense,
                "month_profit": month_income - month_expense,
                "total_transactions": len(transactions)
            },
            "inventory": {
                "total_items": total_items,
                "low_stock_count": len(low_stock_items),
                "low_stock_items": [
                    {
                        "id": i.id,
                        "name": i.name,
                        "current_stock": i.current_stock,
                        "minimum_stock": i.minimum_stock,
                        "unit": i.unit
                    }
                    for i in low_stock_items[:5]
                ]
            },
            "recent_transactions": [
                {
                    "id": t.id,
                    "date": t.date.isoformat(),
                    "type": t.type,
                    "category": t.category,
                    "amount": t.amount,
                    "description": t.description
                }
                for t in recent_transactions
            ]
        }
    }


@router.get("/stats")
async def get_dashboard_stats(
    tenant: UMKM = Depends(get_current_tenant),
    db: Session = Depends(get_db)
):
    """
    Get quick stats for dashboard
    """
    
    # Finance stats
    total_income = db.query(func.sum(Transaction.amount)).filter(
        Transaction.tenant_id == tenant.tenant_id,
        Transaction.type == "pemasukan"
    ).scalar() or 0
    
    total_expense = db.query(func.sum(Transaction.amount)).filter(
        Transaction.tenant_id == tenant.tenant_id,
        Transaction.type == "pengeluaran"
    ).scalar() or 0
    
    # Inventory stats
    total_items = db.query(func.count(InventoryItem.id)).filter(
        InventoryItem.tenant_id == tenant.tenant_id
    ).scalar() or 0
    
    low_stock_count = db.query(func.count(InventoryItem.id)).filter(
        InventoryItem.tenant_id == tenant.tenant_id,
        InventoryItem.current_stock <= InventoryItem.minimum_stock
    ).scalar() or 0
    
    return {
        "success": True,
        "data": {
            "total_income": total_income,
            "total_expense": total_expense,
            "profit": total_income - total_expense,
            "total_inventory_items": total_items,
            "low_stock_items": low_stock_count
        }
    }
