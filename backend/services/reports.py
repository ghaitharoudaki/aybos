"""The low-stock list and the daily report."""

from database import connect


def low_stock():
    """Products that should be ordered soon, the most urgent first."""
    with connect() as db:
        return db.execute("""SELECT products.product_id::text AS "productId",
                      products.name AS "productName",
                      products.sku,
                      inventory.current_stock AS "currentStock",
                      products.reorder_level AS "reorderLevel",
                      products.cost_price AS "costPrice",
                      CASE WHEN current_stock = 0 THEN 'OUT_OF_STOCK'
                           WHEN current_stock <= reorder_level / 2.0 THEN 'CRITICAL'
                           ELSE 'LOW'
                      END AS level,
                      -- The average of four full weeks, so busy and quiet days count the same.
                      (SELECT ROUND(COALESCE(-SUM(quantity_delta), 0) / 28.0, 1)
                       FROM stock_movement_log AS log
                       WHERE log.product_id = products.product_id
                         AND movement_type = 'SALE'
                         AND created_at > LOCALTIMESTAMP - INTERVAL '28 days') AS "soldPerDay"
               FROM products
               JOIN inventory ON inventory.product_id = products.product_id
               WHERE is_active AND (current_stock = 0 OR current_stock <= reorder_level)
               ORDER BY CASE WHEN current_stock = 0 THEN 1
                             WHEN current_stock <= reorder_level / 2.0 THEN 2
                             ELSE 3
                        END,
                        current_stock::numeric / GREATEST(reorder_level, 1),
                        products.name""").fetchall()


def daily_report(day):
    """What was sold on one day, from midnight to midnight."""
    with connect() as db:
        report = db.execute(
            """SELECT COALESCE(SUM(total), 0) AS revenue,
                      COALESCE(SUM(total) FILTER (WHERE tender_type = 'CASH'), 0) AS "cashTotal",
                      COALESCE(SUM(total) FILTER (WHERE tender_type = 'CARD'), 0) AS "cardTotal",
                      COALESCE(SUM(tax_total), 0) AS tax,
                      COUNT(*) AS count,
                      COALESCE(ROUND(AVG(total), 2), 0) AS "averageBasket"
               FROM sales_receipts
               WHERE created_at >= %(day)s::date AND created_at < %(day)s::date + 1""",
            {"day": day},
        ).fetchone()
        report["date"] = day
        report["topProducts"] = db.execute(
            """SELECT products.product_id::text AS "productId",
                      products.name,
                      SUM(sales_items.quantity) AS qty,
                      SUM(sales_items.line_total) AS revenue
               FROM sales_items
               JOIN sales_receipts ON sales_receipts.receipt_id = sales_items.receipt_id
               JOIN products ON products.product_id = sales_items.product_id
               WHERE created_at >= %(day)s::date AND created_at < %(day)s::date + 1
               GROUP BY products.product_id, products.name
               ORDER BY revenue DESC, products.name
               LIMIT 5""",
            {"day": day},
        ).fetchall()
        return report
