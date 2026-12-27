-- ============================================
-- DEMO DATA FOR AYBOS
-- ============================================
-- Fills an empty database with a small supermarket: employees, products, suppliers, four weeks of
-- sales and a few purchase orders. It is the same store that the frontend shows in demo mode.
--
-- Run it once, after database.sql:
--     psql -U postgres -d aybos -f backend/database/seed.sql
--
-- All names, companies and barcodes are invented. Dates are relative to today, so the data always
-- looks fresh. FOR DEVELOPMENT ONLY: every account has the password demo1234.

\set ON_ERROR_STOP on

-- Either everything is added or nothing.
BEGIN;

-- Never mix demo data into a database that is already in use.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM users) OR EXISTS (SELECT 1 FROM products) THEN
        RAISE EXCEPTION 'This database already has data. The demo data needs an empty one';
    END IF;
END $$;


-- ============================================
-- 1. EMPLOYEES
-- ============================================

-- BCrypt hash (work factor 12) of demo1234.
INSERT INTO users (username, full_name, role, status, password_hash)
SELECT username, full_name, role, status, '$2b$12$v0.c69my1TuIuCriA6ALTuEP2Lzdr9hDOBDiyL5T5se181falEXYG'
FROM (VALUES
    ('manager',    'Rana Haddad',  'MANAGER',    'ACTIVE'),
    ('cashier',    'Omar Nasser',  'CASHIER',    'ACTIVE'),
    ('inventory',  'Lina Khoury',  'INVENTORY',  'ACTIVE'),
    ('purchasing', 'Sami Darwish', 'PURCHASING', 'ACTIVE'),
    ('former',     'Maya Saleh',   'CASHIER',    'INACTIVE')
) AS employee (username, full_name, role, status);


-- ============================================
-- 2. CATEGORIES AND PRODUCTS
-- ============================================

INSERT INTO categories (name) VALUES
    ('Bakery'), ('Dairy'), ('Drinks'), ('Fruit and vegetables'), ('Pantry'), ('Household');

-- stock_today is not a column of products. It is what should be on the shelf at the end.
CREATE TEMP TABLE demo_products (
    sku TEXT, barcode TEXT, name TEXT, category TEXT,
    cost_price NUMERIC, selling_price NUMERIC, tax_rate NUMERIC, reorder_level INTEGER, stock_today INTEGER
) ON COMMIT DROP;

INSERT INTO demo_products VALUES
    -- sku, barcode, name, category, cost, price, tax in %, reorder level, stock today
    ('BAK-001', '6211002000002', 'Flat bread, 7 loaves',      'Bakery',                32,  40,  0, 40,  96),
    ('BAK-002', '6211002001375', 'Sesame rings, pack of 6',   'Bakery',                38,  55,  0, 20,   4),
    ('BAK-003', '6211002002747', 'Toast bread 500 g',         'Bakery',                62,  85,  0, 15,  22),
    ('DAI-001', '6211002004116', 'Whole milk 1 L',            'Dairy',                 98, 120,  5, 30,  64),
    ('DAI-002', '6211002005489', 'Plain yoghurt 1 kg',        'Dairy',                105, 135,  5, 24,  19),
    ('DAI-003', '6211002006851', 'White cheese 400 g',        'Dairy',                240, 295,  5, 12,  31),
    ('DAI-004', '6211002008220', 'Labneh 500 g',              'Dairy',                175, 220,  5, 14,   0),
    ('DAI-005', '6211002009593', 'Eggs, tray of 30',          'Dairy',                330, 390,  5, 10,  17),
    ('DRI-001', '6211002010964', 'Drinking water 1.5 L',      'Drinks',                22,  35,  5, 60, 148),
    ('DRI-002', '6211002012333', 'Orange juice 1 L',          'Drinks',               110, 150,  5, 18,  26),
    ('DRI-003', '6211002013705', 'Black tea 450 g',           'Drinks',               390, 480,  5, 10,  23),
    ('DRI-004', '6211002015075', 'Ground coffee 200 g',       'Drinks',               310, 395,  5, 12,   9),
    ('FRU-001', '6211002016447', 'Tomatoes 1 kg',             'Fruit and vegetables',  45,  70,  0, 25,  52),
    ('FRU-002', '6211002017819', 'Cucumbers 1 kg',            'Fruit and vegetables',  40,  65,  0, 25,  38),
    ('FRU-003', '6211002019189', 'Bananas 1 kg',              'Fruit and vegetables', 120, 160,  0, 20,   7),
    ('FRU-004', '6211002020550', 'Lemons 1 kg',               'Fruit and vegetables',  85, 115,  0, 12,  28),
    ('PAN-001', '6211002021922', 'Long grain rice 1 kg',      'Pantry',               145, 180,  5, 30,  73),
    ('PAN-002', '6211002023292', 'Sunflower oil 1 L',         'Pantry',               210, 255,  5, 24,  41),
    ('PAN-003', '6211002024664', 'Olive oil 1 L',             'Pantry',               720, 860,  5,  8,  15),
    ('PAN-004', '6211002026033', 'White sugar 1 kg',          'Pantry',                95, 118,  5, 30,  58),
    ('PAN-005', '6211002027405', 'Red lentils 1 kg',          'Pantry',               130, 165,  5, 16,  34),
    ('PAN-006', '6211002028778', 'Tomato paste 430 g',        'Pantry',                88, 115,  5, 20,   0),
    ('PAN-007', '6211002030146', 'Spaghetti 500 g',           'Pantry',                58,  78,  5, 24,  47),
    ('HOU-001', '6211002031518', 'Dish soap 750 ml',          'Household',            115, 150, 10, 12,  29),
    ('HOU-002', '6211002032881', 'Laundry powder 3 kg',       'Household',            520, 640, 10,  6,  11),
    ('HOU-003', '6211002034250', 'Paper tissues, box of 200', 'Household',             60,  85, 10, 20,  36);

-- The trigger trg_create_product_inventory adds the matching inventory rows with stock 0.
INSERT INTO products (sku, barcode, name, category_id, cost_price, selling_price, tax_rate, reorder_level)
SELECT demo.sku, demo.barcode, demo.name, categories.category_id,
       demo.cost_price, demo.selling_price, demo.tax_rate, demo.reorder_level
FROM demo_products AS demo
JOIN categories ON categories.name = demo.category
ORDER BY demo.sku;


-- ============================================
-- 3. FOUR WEEKS OF SALES
-- ============================================

-- Every line that was sold. Each day has six customers, and every product goes to one of them.
-- Popular products have a high reorder level, and some days are busier than others.
CREATE TEMP TABLE demo_sales ON COMMIT DROP AS
SELECT
    sale.sold_at,
    sale.product_id,
    sale.quantity,
    sale.unit_price,
    sale.quantity * sale.unit_price AS line_total,
    ROUND(sale.quantity * sale.unit_price * sale.tax_rate / 100, 2) AS tax_amount
FROM (
    SELECT
        CURRENT_DATE - days_ago
            + TIME '09:20'
            + INTERVAL '2 hours' * ((products.product_id + days_ago) % 6) AS sold_at,
        products.product_id,
        products.selling_price AS unit_price,
        products.tax_rate,
        ROUND(
            products.reorder_level / 6.0
            * (0.6 + ((products.product_id * 7 + days_ago * 5) % 9) / 10.0)
        )::INTEGER AS quantity
    FROM products
    CROSS JOIN GENERATE_SERIES(1, 27) AS days_ago
) AS sale
WHERE sale.quantity > 0;

-- This morning's sales, one customer per minute after midnight, so they are never in the future.
INSERT INTO demo_sales (sold_at, product_id, quantity, unit_price, line_total, tax_amount)
SELECT
    CURRENT_DATE + INTERVAL '1 minute' * sold.customer,
    products.product_id,
    sold.quantity,
    products.selling_price,
    sold.quantity * products.selling_price,
    ROUND(sold.quantity * products.selling_price * products.tax_rate / 100, 2)
FROM (VALUES
    (1, 'BAK-001', 3), (1, 'DAI-002', 2), (1, 'FRU-001', 1),
    (2, 'PAN-003', 2), (2, 'PAN-001', 2), (2, 'DAI-003', 1),
    (3, 'DRI-001', 4), (3, 'DRI-004', 1), (3, 'BAK-003', 1),
    (4, 'DAI-005', 1), (4, 'DAI-001', 3), (4, 'BAK-001', 2),
    (5, 'HOU-002', 1), (5, 'HOU-001', 1), (5, 'PAN-002', 1)
) AS sold (customer, sku, quantity)
JOIN products ON products.sku = sold.sku;

-- Opening stock: what is on the shelf today plus everything that was sold since.
-- The trigger trg_update_inventory carries every ledger entry over to the inventory table.
INSERT INTO stock_movement_log (product_id, movement_type, quantity_delta, user_id, reason, created_at)
SELECT
    products.product_id,
    'ADJUSTMENT',
    demo.stock_today + COALESCE(SUM(demo_sales.quantity), 0),
    (SELECT user_id FROM users WHERE username = 'inventory'),
    'Opening stock',
    CURRENT_DATE - 28 + TIME '07:30'
FROM products
JOIN demo_products AS demo ON demo.sku = products.sku
LEFT JOIN demo_sales ON demo_sales.product_id = products.product_id
GROUP BY products.product_id, demo.stock_today
HAVING demo.stock_today + COALESCE(SUM(demo_sales.quantity), 0) > 0
ORDER BY products.product_id;

-- One receipt per customer. Every third one is paid by card, and cash is always the exact amount.
INSERT INTO sales_receipts
    (cashier_id, subtotal, tax_total, total, tender_type, amount_tendered, change_due, created_at)
SELECT
    (SELECT user_id FROM users WHERE username = 'cashier'),
    SUM(line_total),
    SUM(tax_amount),
    SUM(line_total + tax_amount),
    CASE WHEN ROW_NUMBER() OVER (ORDER BY sold_at) % 3 = 0 THEN 'CARD' ELSE 'CASH' END,
    SUM(line_total + tax_amount),
    0,
    sold_at
FROM demo_sales
GROUP BY sold_at
ORDER BY sold_at;

-- Normally the trigger trg_record_sale_stock writes the ledger entry of a sale, with the current
-- time. These sales lie in the past, so their entries are written here with the right time.
ALTER TABLE sales_items DISABLE TRIGGER trg_record_sale_stock;

INSERT INTO sales_items (receipt_id, product_id, quantity, unit_price, tax_amount, line_total)
SELECT receipt.receipt_id, sale.product_id, sale.quantity, sale.unit_price, sale.tax_amount, sale.line_total
FROM demo_sales AS sale
JOIN sales_receipts AS receipt ON receipt.created_at = sale.sold_at
ORDER BY receipt.receipt_id, sale.product_id;

INSERT INTO stock_movement_log
    (product_id, movement_type, quantity_delta, receipt_id, user_id, reason, created_at)
SELECT item.product_id, 'SALE', -item.quantity, receipt.receipt_id, receipt.cashier_id, 'Sale', receipt.created_at
FROM sales_items AS item
JOIN sales_receipts AS receipt ON receipt.receipt_id = item.receipt_id
ORDER BY receipt.created_at, item.product_id;

ALTER TABLE sales_items ENABLE TRIGGER trg_record_sale_stock;


-- ============================================
-- 4. SUPPLIERS AND PURCHASE ORDERS
-- ============================================

INSERT INTO suppliers (name, contact_name, phone, email, address, payment_terms, status) VALUES
    ('Ghouta Dairy Farms',    'Hala Mansour', '+963 11 555 0110', 'orders@supplier1.example', 'Damascus', 'COD',   'ACTIVE'),
    ('Barada Foods Trading',  'Karim Aswad',  '+963 11 555 0111', 'orders@supplier2.example', 'Damascus', 'NET30', 'ACTIVE'),
    ('Qasioun Drinks',        'Nour Shami',   '+963 11 555 0112', 'orders@supplier3.example', 'Damascus', 'NET15', 'ACTIVE'),
    ('Clean Home Supplies',   'Fadi Issa',    '+963 11 555 0113', 'orders@supplier4.example', 'Damascus', 'NET30', 'ACTIVE');

-- One order in each interesting state. Orders that were decided also name the manager.
INSERT INTO purchase_orders
    (supplier_id, status, expected_date, created_by, approved_by, approved_at, rejection_reason, created_at)
SELECT
    suppliers.supplier_id,
    demo.status,
    CURRENT_DATE + demo.arrives_in_days,
    (SELECT user_id FROM users WHERE username = 'purchasing'),
    CASE WHEN demo.is_decided THEN (SELECT user_id FROM users WHERE username = 'manager') END,
    CASE WHEN demo.is_decided THEN CURRENT_DATE - 1 + TIME '10:00' END,
    demo.rejection_reason,
    CURRENT_DATE - 2 + TIME '10:00' + INTERVAL '1 minute' * demo.position
FROM (VALUES
    (1, 'Qasioun Drinks',       'ISSUED',   2, TRUE,  NULL),
    (2, 'Barada Foods Trading', 'REJECTED', 2, TRUE,  'We still have enough rice for two weeks.'),
    (3, 'Clean Home Supplies',  'DRAFT',    5, FALSE, NULL),
    (4, 'Barada Foods Trading', 'ISSUED',   0, TRUE,  NULL),
    (5, 'Ghouta Dairy Farms',   'PENDING',  1, FALSE, NULL)
) AS demo (position, supplier, status, arrives_in_days, is_decided, rejection_reason)
JOIN suppliers ON suppliers.name = demo.supplier
ORDER BY demo.position;

-- What was ordered. The orders are found again by supplier and status.
INSERT INTO po_items (po_id, product_id, ordered_qty, unit_cost)
SELECT purchase_orders.po_id, products.product_id, demo.quantity, products.cost_price
FROM (VALUES
    ('Qasioun Drinks',       'ISSUED',   'DRI-004',  24),
    ('Barada Foods Trading', 'REJECTED', 'PAN-001', 200),
    ('Clean Home Supplies',  'DRAFT',    'HOU-002',  10),
    ('Barada Foods Trading', 'ISSUED',   'PAN-006',  48),
    ('Barada Foods Trading', 'ISSUED',   'PAN-007',  24),
    ('Ghouta Dairy Farms',   'PENDING',  'DAI-004',  30),
    ('Ghouta Dairy Farms',   'PENDING',  'DAI-002',  24)
) AS demo (supplier, status, sku, quantity)
JOIN suppliers ON suppliers.name = demo.supplier
JOIN purchase_orders
    ON purchase_orders.supplier_id = suppliers.supplier_id
    AND purchase_orders.status = demo.status
JOIN products ON products.sku = demo.sku
ORDER BY purchase_orders.po_id, products.sku;

COMMIT;

-- What was added.
SELECT
    (SELECT COUNT(*) FROM users) AS users,
    (SELECT COUNT(*) FROM products) AS products,
    (SELECT COUNT(*) FROM suppliers) AS suppliers,
    (SELECT COUNT(*) FROM sales_receipts) AS receipts,
    (SELECT COUNT(*) FROM stock_movement_log) AS ledger_entries,
    (SELECT COUNT(*) FROM purchase_orders) AS purchase_orders;
