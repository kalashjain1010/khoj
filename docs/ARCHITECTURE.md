# Khoj: architecture

Postgres stores users, sessions, and documents. `search` is a generated `tsvector` with a GIN index. Queries use `websearch_to_tsquery`.

The session cookie is httpOnly. Document routes load the user from that cookie, then filter by `user_id`.

Ask calls search, keeps passages that contain the query words, and only then may call Gemini. The model sees the passages, not the rest of the library.
