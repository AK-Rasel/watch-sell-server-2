const express = require("express");
const cors = require("cors");
const { ObjectId } = require("mongodb");
const clientPromise = require("./db");

const app = express();

app.use(cors());
app.use(express.json());

/* ---------------- DB HELPER ---------------- */
async function getDB() {
  const client = await clientPromise;
  return client.db("single-product");
}

/* ---------------- HELPER: validate ObjectId ---------------- */
function toObjectId(id, res) {
  if (!ObjectId.isValid(id)) {
    res.status(400).send({ message: "Invalid id format" });
    return null;
  }
  return new ObjectId(id);
}

/* ---------------- ROUTES ---------------- */

// Home
app.get("/", (req, res) => {
  res.send("Server Running 🚀");
});

// Get all products
app.get("/api/v1/products", async (req, res) => {
  try {
    const db = await getDB();
    const products = await db.collection("products").find().toArray();
    res.send(products);
  } catch (err) {
    res
      .status(500)
      .send({ message: "Failed to fetch products", error: err.message });
  }
});

// Get all cart items
app.get("/api/v1/cart", async (req, res) => {
  try {
    const db = await getDB();
    const cart = await db.collection("carts").find().toArray();
    res.send(cart);
  } catch (err) {
    res
      .status(500)
      .send({ message: "Failed to fetch cart", error: err.message });
  }
});

// Get single product
app.get("/api/v1/product/:id", async (req, res) => {
  try {
    const db = await getDB();
    const id = toObjectId(req.params.id, res);
    if (!id) return;

    const product = await db.collection("products").findOne({ _id: id });

    if (!product) {
      return res.status(404).send({ message: "Product not found" });
    }

    res.send(product);
  } catch (err) {
    res
      .status(500)
      .send({ message: "Failed to fetch product", error: err.message });
  }
});

// Add / Update cart
app.put("/api/v1/cart/:id", async (req, res) => {
  try {
    const db = await getDB();
    const id = toObjectId(req.params.id, res);
    if (!id) return;

    const quantity = parseInt(req.body.quantity, 10) || 1;
    const cartCollection = db.collection("carts");

    const existing = await cartCollection.findOne({ _id: id });

    if (existing) {
      await cartCollection.updateOne({ _id: id }, { $inc: { quantity } });
      return res.send({ message: "Cart updated" });
    }

    // IMPORTANT: spread req.body FIRST, then set _id/quantity —
    // otherwise a stringified _id coming from the frontend product
    // object would overwrite our ObjectId and break future
    // delete/update queries (type mismatch: String vs ObjectId).
    const { _id: _ignored, ...cartData } = req.body;
    await cartCollection.insertOne({
      ...cartData,
      _id: id,
      quantity,
    });

    res.send({ message: "Added to cart" });
  } catch (err) {
    res.status(500).send({ message: "Cart error", error: err.message });
  }
});

// Update quantity (increment / decrement)
app.put("/api/v1/cart/quantity/:id", async (req, res) => {
  try {
    const db = await getDB();
    const id = toObjectId(req.params.id, res);
    if (!id) return;

    const delta = parseInt(req.body.quantity, 10);
    if (Number.isNaN(delta)) {
      return res.status(400).send({ message: "quantity must be a number" });
    }

    const cartCollection = db.collection("carts");
    const existing = await cartCollection.findOne({ _id: id });

    if (!existing) {
      return res.status(404).send({ message: "Not found" });
    }

    const newQuantity = (parseInt(existing.quantity, 10) || 0) + delta;

    if (newQuantity > 0) {
      await cartCollection.updateOne(
        { _id: id },
        { $set: { quantity: newQuantity } },
      );
      return res.send({ message: "Updated", newQuantity });
    }

    await cartCollection.deleteOne({ _id: id });
    res.send({ message: "Removed from cart" });
  } catch (err) {
    res
      .status(500)
      .send({ message: "Error updating quantity", error: err.message });
  }
});

// Delete cart item
app.delete("/api/v1/cart/:id", async (req, res) => {
  try {
    const db = await getDB();
    const id = toObjectId(req.params.id, res);
    if (!id) return;

    const result = await db.collection("carts").deleteOne({ _id: id });

    if (result.deletedCount === 0) {
      return res.status(404).send({ message: "Item not found in cart" });
    }

    res.send({ message: "Deleted successfully" });
  } catch (err) {
    res.status(500).send({ message: "Delete error", error: err.message });
  }
});

module.exports = app;
