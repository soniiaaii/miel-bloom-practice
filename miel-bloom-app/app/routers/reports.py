from datetime import date
from typing import Literal, Optional
from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.schemas.order import OrderStatusType
from app.schemas.report import SalesReportOut, StockReportOut
from app.services import report_service
from app.core.security import require_admin

router = APIRouter(prefix="/api/reports", tags=["Reports"], dependencies=[Depends(require_admin)])


@router.get("/sales", response_model=SalesReportOut)
def sales_report(
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    status: Optional[OrderStatusType] = None,
    delivery_type: Optional[str] = None,
    db: Session = Depends(get_db),
):
    return report_service.get_sales_report(
        db, date_from=date_from, date_to=date_to, status=status, delivery_type=delivery_type
    )


@router.get("/sales/export")
def export_sales_report(
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    status: Optional[OrderStatusType] = None,
    delivery_type: Optional[str] = None,
    db: Session = Depends(get_db),
):
    csv_bytes = report_service.export_sales_csv(
        db, date_from=date_from, date_to=date_to, status=status, delivery_type=delivery_type
    )
    return Response(
        content=csv_bytes,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="sales_report.csv"'},
    )


@router.get("/stock", response_model=StockReportOut)
def stock_report(
    category_id: Optional[int] = None,
    stock_level: Literal["all", "low", "out"] = "all",
    db: Session = Depends(get_db),
):
    return report_service.get_stock_report(db, category_id=category_id, stock_level=stock_level)


@router.get("/stock/export")
def export_stock_report(
    category_id: Optional[int] = None,
    stock_level: Literal["all", "low", "out"] = "all",
    db: Session = Depends(get_db),
):
    csv_bytes = report_service.export_stock_csv(db, category_id=category_id, stock_level=stock_level)
    return Response(
        content=csv_bytes,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="stock_report.csv"'},
    )