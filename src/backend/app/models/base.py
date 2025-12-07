"""
Base mixins untuk models
"""

from sqlalchemy import Column, String, DateTime
from sqlalchemy.ext.declarative import declared_attr
from datetime import datetime


class TenantMixin:
    """
    Mixin untuk multi-tenant support
    Setiap model yang inherit ini akan punya tenant_id
    """
    
    @declared_attr
    def tenant_id(cls):
        return Column(String(50), nullable=False, index=True)


class TimestampMixin:
    """
    Mixin untuk timestamp fields
    Auto-manage created_at dan updated_at
    """
    
    @declared_attr
    def created_at(cls):
        return Column(DateTime, default=datetime.utcnow, nullable=False)
    
    @declared_attr
    def updated_at(cls):
        return Column(
            DateTime,
            default=datetime.utcnow,
            onupdate=datetime.utcnow,
            nullable=False
        )
