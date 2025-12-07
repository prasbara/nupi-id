"""
Inventory endpoints
- CRUD items
- Stock movements
- Low stock alerts
- AI optimization
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional

from ...database import get_db
from ...models.umkm import UMKM
from ...models.inventory import InventoryItem, StockMovement
from ...schemas.inventory import (
    InventoryItemCreate,
    InventoryItemUpdate,
    InventoryItemResponse,
    StockMovementCreate
)
from ...api.deps import get_current_tenant
from ...services.groq_service import groq_service
from loguru import logger

router = APIRouter(prefix="/inventory")


@router.get("/items", response_model=List[InventoryItemResponse])
async def get_items(
    skip: int = 0,
    limit: int = 100,
    category: Optional[str] = None,
    low_stock_only: bool = False,
    tenant: UMKM = Depends(get_current_tenant),
    db: Session = Depends(get_db)
):
    """
    Get all inventory items
    """
    query = db.query(InventoryItem).filter(
        InventoryItem.tenant_id == tenant.tenant_id
    )
    
    if category:
        query = query.filter(InventoryItem.category == category)
    
    if low_stock_only:
        query = query.filter(InventoryItem.current_stock <= InventoryItem.minimum_stock)
    
    items = query.offset(skip).limit(limit).all()
    
    return items


@router.post("/items", response_model=InventoryItemResponse, status_code=status.HTTP_201_CREATED)
async def create_item(
    item: InventoryItemCreate,
    tenant: UMKM = Depends(get_current_tenant),
    db: Session = Depends(get_db)
):
    """
    Create new inventory item
    """
    db_item = InventoryItem(
        tenant_id=tenant.tenant_id,
        **item.dict()
    )
    
    db.add(db_item)
    db.commit()
    db.refresh(db_item)
    
    logger.info(f"Inventory item created: {item.name} for {tenant.business_name}")
    
    return db_item


@router.get("/items/{item_id}", response_model=InventoryItemResponse)
async def get_item(
    item_id: int,
    tenant: UMKM = Depends(get_current_tenant),
    db: Session = Depends(get_db)
):
    """
    Get single item
    """
    item = db.query(InventoryItem).filter(
        InventoryItem.id == item_id,
        InventoryItem.tenant_id == tenant.tenant_id
    ).first()
    
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    
    return item


@router.put("/items/{item_id}", response_model=InventoryItemResponse)
async def update_item(
    item_id: int,
    item_update: InventoryItemUpdate,
    tenant: UMKM = Depends(get_current_tenant),
    db: Session = Depends(get_db)
):
    """
    Update inventory item
    """
    db_item = db.query(InventoryItem).filter(
        InventoryItem.id == item_id,
        InventoryItem.tenant_id == tenant.tenant_id
    ).first()
    
    if not db_item:
        raise HTTPException(status_code=404, detail="Item not found")
    
    update_data = item_update.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_item, field, value)
    
    db.commit()
    db.refresh(db_item)
    
    logger.info(f"Inventory item updated: ID {item_id}")
    
    return db_item


@router.delete("/items/{item_id}")
async def delete_item(
    item_id: int,
    tenant: UMKM = Depends(get_current_tenant),
    db: Session = Depends(get_db)
):
    """
    Delete inventory item
    """
    db_item = db.query(InventoryItem).filter(
        InventoryItem.id == item_id,
        InventoryItem.tenant_id == tenant.tenant_id
    ).first()
    
    if not db_item:
        raise HTTPException(status_code=404, detail="Item not found")
    
    db.delete(db_item)
    db.commit()
    
    logger.info(f"Inventory item deleted: ID {item_id}")
    
    return {"success": True, "message": "Item deleted"}


@router.post("/movements")
async def create_stock_movement(
    movement: StockMovementCreate,
    tenant: UMKM = Depends(get_current_tenant),
    db: Session = Depends(get_db)
):
    """
    Create stock movement (masuk/keluar)
    Updates item current_stock automatically
    """
    # Check if item exists
    item = db.query(InventoryItem).filter(
        InventoryItem.id == movement.item_id,
        InventoryItem.tenant_id == tenant.tenant_id
    ).first()
    
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    
    # Create movement
    db_movement = StockMovement(
        tenant_id=tenant.tenant_id,
        **movement.dict()
    )
    db.add(db_movement)
    
    # Update item stock
    if movement.type == "masuk":
        item.current_stock += movement.quantity
    elif movement.type == "keluar":
        if item.current_stock < movement.quantity:
            raise HTTPException(
                status_code=400,
                detail=f"Stok tidak cukup. Stok saat ini: {item.current_stock}"
            )
        item.current_stock -= movement.quantity
    
    db.commit()
    db.refresh(db_movement)
    
    logger.info(f"Stock movement: {movement.type} {movement.quantity} {item.unit} for {item.name}")
    
    return {
        "success": True,
        "message": "Stock movement created",
        "movement": {
            "id": db_movement.id,
            "type": db_movement.type,
            "quantity": db_movement.quantity,
            "new_stock": item.current_stock
        }
    }


@router.get("/low-stock-alert")
async def get_low_stock_alert(
    tenant: UMKM = Depends(get_current_tenant),
    db: Session = Depends(get_db)
):
    """
    Get low stock items alert
    """
    low_stock_items = db.query(InventoryItem).filter(
        InventoryItem.tenant_id == tenant.tenant_id,
        InventoryItem.current_stock <= InventoryItem.minimum_stock
    ).all()
    
    return {
        "success": True,
        "alert_count": len(low_stock_items),
        "items": [
            {
                "id": item.id,
                "name": item.name,
                "current_stock": item.current_stock,
                "minimum_stock": item.minimum_stock,
                "unit": item.unit,
                "shortage": item.minimum_stock - item.current_stock
            }
            for item in low_stock_items
        ]
    }


@router.get("/ai-optimization")
async def get_ai_inventory_optimization(
    tenant: UMKM = Depends(get_current_tenant),
    db: Session = Depends(get_db)
):
    """
    Get AI-powered inventory optimization
    """
    if not groq_service.is_available():
        raise HTTPException(
            status_code=503,
            detail="AI service tidak tersedia"
        )
    
    items = db.query(InventoryItem).filter(
        InventoryItem.tenant_id == tenant.tenant_id
    ).all()
    
    if not items:
        raise HTTPException(
            status_code=400,
            detail="Belum ada data inventory untuk dianalisis"
        )
    
    # Convert to dict
    items_data = [
        {
            "id": item.id,
            "name": item.name,
            "current_stock": item.current_stock,
            "minimum_stock": item.minimum_stock,
            "unit": item.unit,
            "category": item.category
        }
        for item in items
    ]
    
    # Get AI analysis
    analysis = await groq_service.analyze_inventory(
        items=items_data,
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
    Get unique categories
    """
    categories = db.query(InventoryItem.category).filter(
        InventoryItem.tenant_id == tenant.tenant_id,
        InventoryItem.category.isnot(None)
    ).distinct().all()
    
    category_list = [c[0] for c in categories if c[0]]
    
    return {
        "success": True,
        "categories": category_list
    }
