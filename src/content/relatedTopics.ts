import { courses } from "./index";

const relatedTopics: Record<string, readonly [string, string]> = {
  "what-is-spark": ["databricks-sql-and-pyspark", "narrow-vs-wide"],
  "rdd-vs-dataframe": ["narrow-vs-wide", "databricks-sql-and-pyspark"],
  "job-stage-task": ["narrow-vs-wide", "performance-cost-and-capacity"],
  "what-is-delta-lake": ["lakehouse-table-formats", "delta-log-merge"],
  "acid-on-a-data-lake": ["delta-log-merge", "lakehouse-table-formats"],
  "narrow-vs-wide": ["job-stage-task", "skew-and-salting"],
  "join-strategies": ["skew-and-salting", "fact-vs-dimension-tables"],
  "partitioning-file-sizing": ["compaction-and-small-files", "performance-cost-and-capacity"],
  "skew-and-salting": ["join-strategies", "job-stage-task"],
  "predicate-partition-pruning": ["parquet-internals", "columnar-vs-row-storage"],
  "caching-vs-checkpointing": ["watermarks-state-eviction", "job-stage-task"],
  "watermarks-state-eviction": ["exactly-once-idempotency", "batch-vs-streaming-features"],
  "exactly-once-idempotency": ["dags-and-idempotent-design", "backfills-and-reprocessing"],
  "delta-log-merge": ["acid-on-a-data-lake", "slowly-changing-dimensions"],
  "schema-enforcement-evolution": ["schema-registries-and-contracts", "data-contracts-and-dependencies"],
  "olap-vs-oltp": ["columnar-vs-row-storage", "lakehouse-vs-warehouse-vs-lake"],
  "star-vs-snowflake-schema": ["fact-vs-dimension-tables", "semantic-layers-for-ai"],
  "fact-vs-dimension-tables": ["star-vs-snowflake-schema", "slowly-changing-dimensions"],
  "slowly-changing-dimensions": ["delta-log-merge", "feature-stores"],
  "columnar-vs-row-storage": ["parquet-internals", "olap-vs-oltp"],
  "dags-and-idempotent-design": ["exactly-once-idempotency", "backfills-and-reprocessing"],
  "backfills-and-reprocessing": ["dags-and-idempotent-design", "platform-architecture-and-incremental-ingestion"],
  "scheduling-vs-event-driven": ["orchestrators-airflow-dagster-prefect", "batch-vs-streaming-features"],
  "orchestrators-airflow-dagster-prefect": ["dags-and-idempotent-design", "data-pipeline-cicd-and-promotion"],
  "data-contracts-and-dependencies": ["schema-registries-and-contracts", "data-product-ownership-and-delivery"],
  "data-observability-pillars": ["anomaly-detection-in-pipelines", "production-support-and-root-cause-analysis"],
  "schema-registries-and-contracts": ["schema-enforcement-evolution", "data-contracts-and-dependencies"],
  "assertion-based-testing": ["reusable-and-tested-data-engineering", "data-contracts-and-dependencies"],
  "anomaly-detection-in-pipelines": ["data-observability-pillars", "production-support-and-root-cause-analysis"],
  "lineage-and-incident-response": ["governance-and-provenance-for-ai", "production-support-and-root-cause-analysis"],
  "parquet-internals": ["columnar-vs-row-storage", "predicate-partition-pruning"],
  "lakehouse-table-formats": ["what-is-delta-lake", "catalogs-and-interop"],
  "compaction-and-small-files": ["partitioning-file-sizing", "lakehouse-table-formats"],
  "lakehouse-vs-warehouse-vs-lake": ["olap-vs-oltp", "lakehouse-table-formats"],
  "catalogs-and-interop": ["lakehouse-table-formats", "unity-catalog-and-access-controls"],
  "feature-stores": ["batch-vs-streaming-features", "slowly-changing-dimensions"],
  "batch-vs-streaming-features": ["feature-stores", "watermarks-state-eviction"],
  "vector-embeddings-and-vector-stores": ["hybrid-search-and-reranking", "rag-pipeline-data-engineering"],
  "rag-pipeline-data-engineering": ["parsing-unstructured-documents", "hybrid-search-and-reranking"],
  "data-engineering-for-fine-tuning": ["governance-and-provenance-for-ai", "parsing-unstructured-documents"],
  "text-to-sql-and-agentic-etl": ["semantic-layers-for-ai", "agent-loops-and-tool-calling"],
  "semantic-layers-for-ai": ["text-to-sql-and-agentic-etl", "star-vs-snowflake-schema"],
  "context-pipelines-for-agents": ["rag-pipeline-data-engineering", "governance-and-provenance-for-ai"],
  "governance-and-provenance-for-ai": ["lineage-and-incident-response", "unity-catalog-and-access-controls"],
  "where-data-engineering-is-heading": ["context-pipelines-for-agents", "data-product-ownership-and-delivery"],
  "parsing-unstructured-documents": ["rag-pipeline-data-engineering", "building-a-retrieval-eval-set"],
  "hybrid-search-and-reranking": ["vector-embeddings-and-vector-stores", "building-a-retrieval-eval-set"],
  "building-a-retrieval-eval-set": ["hybrid-search-and-reranking", "assertion-based-testing"],
  "exposing-pipelines-as-agent-tools": ["agent-loops-and-tool-calling", "governance-and-provenance-for-ai"],
  "agent-loops-and-tool-calling": ["exposing-pipelines-as-agent-tools", "text-to-sql-and-agentic-etl"],
  "platform-architecture-and-incremental-ingestion": ["backfills-and-reprocessing", "exactly-once-idempotency"],
  "databricks-sql-and-pyspark": ["rdd-vs-dataframe", "performance-cost-and-capacity"],
  "unity-catalog-and-access-controls": ["catalogs-and-interop", "governance-and-provenance-for-ai"],
  "performance-cost-and-capacity": ["partitioning-file-sizing", "job-stage-task"],
  "data-pipeline-cicd-and-promotion": ["reusable-and-tested-data-engineering", "orchestrators-airflow-dagster-prefect"],
  "reusable-and-tested-data-engineering": ["assertion-based-testing", "data-pipeline-cicd-and-promotion"],
  "production-support-and-root-cause-analysis": ["lineage-and-incident-response", "data-observability-pillars"],
  "data-product-ownership-and-delivery": ["data-contracts-and-dependencies", "production-support-and-root-cause-analysis"],
};

const lessons = courses.flatMap(course => course.topics.map(topic => ({ course, topic })));
const lessonsById = new Map(lessons.map(lesson => [lesson.topic.id, lesson]));
if (lessonsById.size !== lessons.length) throw new Error("Lesson IDs must be unique for related topics.");

export function getRelatedTopics(topicId: string): typeof lessons {
  const ids = relatedTopics[topicId];
  if (!ids || ids[0] === ids[1] || ids.includes(topicId)) {
    throw new Error(`Invalid related topics for ${topicId}.`);
  }
  return ids.map(id => {
    const lesson = lessonsById.get(id);
    if (!lesson) throw new Error(`Unknown related topic ${id} for ${topicId}.`);
    return lesson;
  });
}
