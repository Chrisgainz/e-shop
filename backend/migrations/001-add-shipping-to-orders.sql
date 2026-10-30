ALTER TABLE orders
  ADD COLUMN customer_postal_code VARCHAR(10)  DEFAULT NULL AFTER customer_address,
  ADD COLUMN customer_city        VARCHAR(100) DEFAULT NULL AFTER customer_postal_code,
  ADD COLUMN shipping_method      ENUM('home_delivery','service_point','parcel_locker') DEFAULT NULL,
  ADD COLUMN shipping_cost        DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  ADD COLUMN service_point_id      VARCHAR(20)  DEFAULT NULL,
  ADD COLUMN service_point_country CHAR(2)      DEFAULT NULL,
  ADD COLUMN service_point_name    VARCHAR(255) DEFAULT NULL,
  ADD COLUMN service_point_address VARCHAR(255) DEFAULT NULL;
