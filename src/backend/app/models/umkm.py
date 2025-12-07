"""
UMKM model - tenant data
"""

from sqlalchemy import Column, Integer, String, DateTime
from datetime import datetime
from ..database import Base


class UMKM(Base):
    __tablename__ = "umkm"
    
    id = Column(Integer, primary_key=True, index=True)
    tenant_id = Column(String(50), unique=True, nullable=False, index=True)
    
    # Business info
    business_name = Column(String(200), nullable=False)
    business_type = Column(String(100))  # kuliner, fashion, jasa, retail, dll
    description = Column(String(500))
    
    # Owner info
    owner_name = Column(String(200))
    email = Column(String(200), unique=True, index=True)
    phone = Column(String(50))
    address = Column(String(500))
    
    # Legal
    nib = Column(String(100))
    npwp = Column(String(100))
    
    # Timestamps
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    def __repr__(self):
        return f"<UMKM {self.business_name}>"
