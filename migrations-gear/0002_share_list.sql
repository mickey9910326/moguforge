-- For the list of the newest shares. The program before this one goes on with it: it names the columns it writes.
ALTER TABLE shares ADD COLUMN arcana INTEGER; -- class_id, or NULL: none, or made before this column
CREATE INDEX shares_created ON shares (created_at);
