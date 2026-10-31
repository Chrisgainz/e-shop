import { algoliasearch } from "algoliasearch";

const APP_ID = process.env.ALGOLIA_APP_ID ?? "";
const ADMIN_KEY = process.env.ALGOLIA_ADMIN_KEY ?? "";
const SEARCH_KEY = process.env.ALGOLIA_SEARCH_KEY ?? "";
const INDEX_NAME = process.env.ALGOLIA_INDEX ?? "products";

const adminClient = algoliasearch(APP_ID, ADMIN_KEY);
const searchClient = algoliasearch(APP_ID, SEARCH_KEY);

const sortIndexes = {
  relevance: INDEX_NAME,
  price_asc: `${INDEX_NAME}_price_asc`,
  price_desc: `${INDEX_NAME}_price_desc`,
  name_asc: `${INDEX_NAME}_name_asc`,
};

export async function configureSearchIndex() {
  const replicas = [
    `${INDEX_NAME}_price_asc`,
    `${INDEX_NAME}_price_desc`,
    `${INDEX_NAME}_name_asc`,
  ];

  await adminClient.setSettings({
    indexName: INDEX_NAME,
    indexSettings: {
      attributesForFaceting: ["category", "stock"],
      replicas,
    },
  });

  const ranking = [
    "typo",
    "geo",
    "words",
    "filters",
    "proximity",
    "attribute",
    "exact",
    "custom",
  ];

  await adminClient.setSettings({
    indexName: replicas[0],
    indexSettings: { ranking: ["asc(price)", ...ranking] },
  });

  await adminClient.setSettings({
    indexName: replicas[1],
    indexSettings: { ranking: ["desc(price)", ...ranking] },
  });

  await adminClient.setSettings({
    indexName: replicas[2],
    indexSettings: { ranking: ["asc(name)", ...ranking] },
  });
}

function toAlgoliaRecord(product) {
  const objectID = product.sku ? String(product.sku) : `product-${product.id}`;

  return {
    objectID,
    id: product.id,
    sku: product.sku ?? "",
    name: product.name,
    category: product.category ?? "",
    price: Number(product.price),
    stock: Number(product.stock ?? 0),
    description: product.description ?? "",
    image_url: product.image_url ?? "",
  };
}

export async function indexProducts(products) {
  if (products.length === 0) {
    return 0;
  }

  const records = products.map(toAlgoliaRecord);

  await adminClient.saveObjects(
    {
      indexName: INDEX_NAME,
      objects: records,
      waitForTasks: true,
    },
    {
      timeouts: {
        connect: 2000,
        read: 5000,
        write: 5000,
      },
    },
  );

  return records.length;
}

export async function removeProducts(objectIDs) {
  if (objectIDs.length === 0) {
    return 0;
  }

  await adminClient.deleteObjects(
    {
      indexName: INDEX_NAME,
      objectIDs: objectIDs.map(String),
    },
    {
      timeouts: {
        connect: 2000,
        read: 5000,
        write: 5000,
      },
    },
  );

  return objectIDs.length;
}

export async function searchProducts(
  searchText,
  page = 1,
  pageSize = 10,
  filters = {},
  sortBy = "relevance",
) {
  const searchParams = {
    query: searchText,
    page: page - 1,
    hitsPerPage: pageSize,
    facets: ["category"],
    maxValuesPerFacet: 100,
  };

  const algoliaFilters = [];

  if (filters.category) {
    algoliaFilters.push(
      `category:"${filters.category.replace(/["\\]/g, "\\$&")}"`,
    );
  }

  if (filters.inStock === true) {
    algoliaFilters.push("stock > 0");
  } else if (filters.inStock === false) {
    algoliaFilters.push("stock = 0");
  }

  if (algoliaFilters.length > 0) {
    searchParams.filters = algoliaFilters.join(" AND ");
  }

  const indexName = sortIndexes[sortBy] ?? INDEX_NAME;

  const response = await searchClient.searchSingleIndex(
    {
      indexName,
      searchParams,
    },
    {
      timeouts: {
        connect: 2000,
        read: 5000,
        write: 5000,
      },
    },
  );

  const products = response.hits.map((hit) => ({
    id: hit.id,
    sku: hit.sku,
    name: hit.name,
    category: hit.category,
    price: hit.price,
    stock: hit.stock,
    description: hit.description,
    image_url: hit.image_url,
  }));

  const total = response.nbHits ?? 0;

  return {
    data: products,
    meta: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
      categories: Object.keys(response.facets?.category ?? {}),
    },
  };
}
