-- Secrets come from the container environment, never from this file.
\getenv auth_password AUTH_DB_PASSWORD
\getenv product_password PRODUCT_DB_PASSWORD
\getenv demo_username DEMO_USERNAME
\getenv demo_password DEMO_PASSWORD

CREATE EXTENSION pgcrypto;

CREATE TABLE users (
  id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username      VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE products (
  id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        VARCHAR(120) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price       NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  stock       INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0)
);

-- bcrypt hash, cost 12
INSERT INTO users (username, password_hash)
VALUES (:'demo_username', crypt(:'demo_password', gen_salt('bf', 12)));

INSERT INTO products (name, description, price, stock) VALUES
  ('Mechanical Keyboard', 'Hot-swappable 75% keyboard', 2990.00, 15),
  ('Wireless Mouse', 'Ergonomic mouse with USB-C charging', 1290.00, 40),
  ('USB-C Hub', '7-in-1 hub with HDMI and Ethernet', 1590.50, 25);

-- Each service can read only the table it needs.
CREATE ROLE auth_service LOGIN PASSWORD :'auth_password';
CREATE ROLE product_service LOGIN PASSWORD :'product_password';
GRANT SELECT ON users TO auth_service;
GRANT SELECT ON products TO product_service;
