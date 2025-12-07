"""
Inventory models - items & stock movements
"""

from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text
from datetime import datetime
from ..database import Base
from .base import TenantMixin, TimestampMixin


class InventoryItem(Base, TenantMixin, TimestampMixin):
    __tablename__ = "inventory_items"
    
    id = Column(Integer, primary_key=True, index=True)
    
    # Item info
    name = Column(String(200), nullable=False)
    sku = Column(String(100))
    category = Column(String(100))
    unit = Column(String(50), default="pcs")  # pcs, kg, liter, dll
    
    # Stock info
    current_stock = Column(Integer, default=0)
    minimum_stock = Column(Integer, default=10)
    
    # Pricing (optional)
    purchase_price = Column(Integer, default=0)
    selling_price = Column(Integer, default=0)
    
    # Additional info
    description = Column(Text)
    image_url = Column(String(500))
    
    def __repr__(self):
        return f"<InventoryItem {self.name} ({self.current_stock} {self.unit})>"


class StockMovement(Base, TenantMixin, TimestampMixin):
    __tablename__ = "stock_movements"
    
    id = Column(Integer, primary_key=True, index=True)
    
    # Reference to item
    item_id = Column(Integer, ForeignKey('inventory_items.id'), nullable=False)
    
    # Movement data
    date = Column(DateTime, nullable=False, index=True)
    type = Column(String(20), nullable=False)  # masuk, keluar
    quantity = Column(Integer, nullable=False)
    
    # Details
    description = Column(Text)
    reference_number = Column(String(100))
    
    def __repr__(self):
        return f"<StockMovement {self.type} {self.quantity}>"
