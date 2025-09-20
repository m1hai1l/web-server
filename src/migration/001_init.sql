CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    balance NUMERIC(12,2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS payments_history (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL,
    action TEXT NOT NULL,
    amount NUMERIC(12,2) NOT NULL,
    ts TIMESTAMP NOT NULL DEFAULT now(),
    CONSTRAINT fk_user FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE
);

INSERT INTO users (id, balance) VALUES (1, 1000.00);
INSERT INTO payments_history (user_id, action, amount) VALUES (1, 'initbalance', 1000.00) 