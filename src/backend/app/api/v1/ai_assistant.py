"""
AI Assistant endpoints
- Chat with AI
- Trend forecasting
- Social media caption generation
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from ...database import get_db
from ...models.umkm import UMKM
from ...models.finance import Transaction
from ...models.inventory import InventoryItem
from ...schemas.ai import ChatRequest, ChatResponse, SocialCaptionRequest, TrendForecastRequest
from ...api.deps import get_current_tenant
from ...services.groq_service import groq_service
from loguru import logger

router = APIRouter(prefix="/ai")


@router.post("/chat", response_model=ChatResponse)
async def chat_with_ai(
    request: ChatRequest,
    tenant: UMKM = Depends(get_current_tenant),
    db: Session = Depends(get_db)
):
    """
    Chat dengan AI Assistant
    AI akan aware dengan context bisnis (finance, inventory, dll)
    """
    if not groq_service.is_available():
        raise HTTPException(
            status_code=503,
            detail="AI service tidak tersedia. Pastikan GROQ_API_KEY sudah diset."
        )
    
    # Build context from database
    context = {}
    
    # Finance context
    transactions = db.query(Transaction).filter(
        Transaction.tenant_id == tenant.tenant_id
    ).limit(100).all()
    
    if transactions:
        context['transactions'] = [
            {
                'type': t.type,
                'amount': t.amount,
                'category': t.category,
                'date': t.date.isoformat()
            }
            for t in transactions
        ]
    
    # Inventory context
    items = db.query(InventoryItem).filter(
        InventoryItem.tenant_id == tenant.tenant_id
    ).limit(50).all()
    
    if items:
        context['inventory'] = [
            {
                'name': i.name,
                'current_stock': i.current_stock,
                'minimum_stock': i.minimum_stock,
                'unit': i.unit
            }
            for i in items
        ]
    
    # Get AI response
    response = await groq_service.chatbot_assistant(
        user_message=request.message,
        context=context,
        business_type=tenant.business_type or "umum",
        conversation_history=request.conversation_history
    )
    
    logger.info(f"AI chat for {tenant.business_name}: {request.message[:50]}...")
    
    return {
        "success": True,
        "response": response,
        "powered_by": "Groq AI"
    }


@router.post("/social-caption")
async def generate_social_caption(
    request: SocialCaptionRequest,
    tenant: UMKM = Depends(get_current_tenant)
):
    """
    Generate social media caption dengan Groq AI
    """
    if not groq_service.is_available():
        raise HTTPException(
            status_code=503,
            detail="AI service tidak tersedia"
        )
    
    captions = await groq_service.generate_social_caption(
        product_name=request.product_name,
        product_category=request.product_category,
        target_audience=request.target_audience,
        tone=request.tone
    )
    
    logger.info(f"Social caption generated for {tenant.business_name}: {request.product_name}")
    
    return {
        "success": True,
        "data": captions,
        "powered_by": "Groq AI"
    }


@router.get("/trend-forecast")
async def forecast_trend(
    days: int = 30,
    tenant: UMKM = Depends(get_current_tenant),
    db: Session = Depends(get_db)
):
    """
    Prediksi trend penjualan dengan AI
    """
    if not groq_service.is_available():
        raise HTTPException(
            status_code=503,
            detail="AI service tidak tersedia"
        )
    
    # Get historical sales data (pemasukan)
    sales = db.query(Transaction).filter(
        Transaction.tenant_id == tenant.tenant_id,
        Transaction.type == "pemasukan"
    ).order_by(Transaction.date.desc()).limit(90).all()
    
    if not sales:
        raise HTTPException(
            status_code=400,
            detail="Belum ada data penjualan untuk diprediksi"
        )
    
    # Convert to dict
    historical_data = [
        {
            'date': s.date.isoformat(),
            'amount': s.amount,
            'category': s.category
        }
        for s in sales
    ]
    
    # Get AI prediction
    forecast = await groq_service.predict_sales_trend(
        historical_data=historical_data,
        business_type=tenant.business_type or "umum",
        days=days
    )
    
    logger.info(f"Trend forecast generated for {tenant.business_name}")
    
    return {
        "success": True,
        "data": forecast,
        "powered_by": "Groq AI"
    }


@router.get("/health")
async def ai_health_check():
    """
    Check AI service health
    """
    is_available = groq_service.is_available()
    
    return {
        "success": True,
        "ai_service": "Groq",
        "status": "available" if is_available else "unavailable",
        "model": groq_service.model if is_available else None
    }
