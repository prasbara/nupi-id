"""
Finance models - transactions
"""

from sqlalchemy import Column, Integer, String, DateTime, BigInteger, Text
from datetime import datetime
from ..database import Base
from .base import TenantMixin, TimestampMixin


class Transaction(Base, TenantMixin, TimestampMixin):
    __tablename__ = "transactions"
    
    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    
    # Transaction data
    date = Column(DateTime, nullable=False, index=True)
    type = Column(String(20), nullable=False)  # pemasukan, pengeluaran
    category = Column(String(100))
    amount = Column(BigInteger, nullable=False)  # in Rupiah
    description = Column(Text)
    
    # Optional metadata
    payment_method = Column(String(50))  # cash, transfer, e-wallet
    reference_number = Column(String(100))
    
    # Index untuk query performance
    __table_args__ = (
        {'comment': 'Transaction records for multi-tenant UMKM'}
    )
    
    def __repr__(self):
        return f"<Transaction {self.type} Rp{self.amount:,}>"
