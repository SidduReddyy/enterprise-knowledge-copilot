-- Enable the pgvector extension for dense vector embeddings
CREATE EXTENSION IF NOT EXISTS vector;

-- Enable UUID extension if needed
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Full text search dictionary configurations if needed
-- Standard english dictionary is used for TSVECTOR columns
