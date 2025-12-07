"""
Finance schemas
"""

from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional, Literal


class TransactionCreate(BaseModel):
    """Create transaction"""
    date: datetime
    type: Literal["pemasukan", "pengeluaran"]
    category: str = Field(max_length=100)
    amount: int = Field(gt=0, description="Amount in Rupiah")
    description: Optional[str] = Field(None, max_length=500)
    payment_method: Optional[str] = None


class TransactionUpdate(BaseModel):
    """Update transaction"""
    date: Optional[datetime] = None
    type: Optional[Literal["pemasukan", "pengeluaran"]] = None
    category: Optional[str] = None
    amount: Optional[int] = Field(None, gt=0)
    description: Optional[str] = None
    payment_method: Optional[str] = None


class TransactionResponse(BaseModel):
    """Transaction response"""
    id: int
    tenant_id: str
    date: datetime
    type: str
    category: Optional[str]
    amount: int
    description: Optional[str]
    payment_method: Optional[str]
    created_at: datetime
    
    class Config:
        from_attributes = True
