"""
Inventory schemas
"""

from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


class InventoryItemCreate(BaseModel):
    """Create inventory item"""
    name: str = Field(max_length=200)
    sku: Optional[str] = None
    category: Optional[str] = None
    unit: str = Field(default="pcs", max_length=50)
    current_stock: int = Field(default=0, ge=0)
    minimum_stock: int = Field(default=10, ge=0)
    purchase_price: Optional[int] = Field(None, ge=0)
    selling_price: Optional[int] = Field(None, ge=0)
    description: Optional[str] = None


class InventoryItemUpdate(BaseModel):
    """Update inventory item"""
    name: Optional[str] = None
    category: Optional[str] = None
    unit: Optional[str] = None
    minimum_stock: Optional[int] = Field(None, ge=0)
    purchase_price: Optional[int] = Field(None, ge=0)
    selling_price: Optional[int] = Field(None, ge=0)
    description: Optional[str] = None


class InventoryItemResponse(BaseModel):
    """Inventory item response"""
    id: int
    tenant_id: str
    name: str
    sku: Optional[str]
    category: Optional[str]
    unit: str
    current_stock: int
    minimum_stock: int
    purchase_price: Optional[int]
    selling_price: Optional[int]
    description: Optional[str]
    created_at: datetime
    
    class Config:
        from_attributes = True


class StockMovementCreate(BaseModel):
    """Create stock movement"""
    item_id: int
    date: datetime
    type: str = Field(pattern="^(masuk|keluar)$")
    quantity: int = Field(gt=0)
    description: Optional[str] = None
