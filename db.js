const { MongoClient, ServerApiVersion } = require("mongodb");
require("dotenv").config();

const { DB_USERNAME, DB_PASS } = process.env;

if (!DB_USERNAME || !DB_PASS) {
  throw new Error(
    "Missing DB_USERNAME or DB_PASS in environment variables (.env file)",
  );
}

const uri = `mongodb+srv://${DB_USERNAME}:${DB_PASS}@single-product-1.0t8uz5o.mongodb.net/?retryWrites=true&w=majority&appName=single-product-1`;

// Use a global cached promise so we don't create a new connection
// on every hot-reload / serverless invocation.
if (!global._mongoClientPromise) {
  const client = new MongoClient(uri, {
    serverApi: {
      version: ServerApiVersion.v1,
      strict: true,
      deprecationErrors: true,
    },
  });

  global._mongoClientPromise = client
    .connect()
    .then((connectedClient) => {
      console.log("✅ MongoDB connected");
      return connectedClient;
    })
    .catch((err) => {
      console.error("❌ MongoDB connection failed:", err.message);
      throw err;
    });
}

module.exports = global._mongoClientPromise;
