CREATE TABLE request_limit (
  bucket text PRIMARY KEY,
  hits integer NOT NULL,
  expires timestamp NOT NULL
);
CREATE INDEX limit_expiry ON request_limit(expires);
CREATE INDEX session_expiry ON session_token(expires);