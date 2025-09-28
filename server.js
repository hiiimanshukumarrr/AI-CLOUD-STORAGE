require('dotenv').config();
const express = require("express");
const multer = require("multer");
const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

// MongoDB connection
mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true });

// File schema
const File = mongoose.model("File", new mongoose.Schema({
  fileName: String,
  filePath: String,
  mimeType: String,
  uploadDate: Date
}));

// Multer setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) => cb(null, Date.now() + "-" + file.originalname)
});
const upload = multer({ storage });

// Serve static files
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Upload API
app.post("/upload", upload.single("file"), async (req, res) => {
  try {
    const newFile = await File.create({
      fileName: req.file.originalname,
      filePath: req.file.path,
      mimeType: req.file.mimetype,
      uploadDate: new Date()
    });
    res.json({ success: true, file: newFile });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Upload failed" });
  }
});

// List files
app.get("/files", async (req, res) => {
  try {
    const files = await File.find().sort({ uploadDate: -1 });
    res.json(files);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch files" });
  }
});

// Download file
app.get("/download/:filename", async (req, res) => {
  try {
    const fileName = req.params.filename;
    const file = await File.findOne({ fileName });
    if (!file) return res.status(404).send("File not found");
    res.download(path.resolve(file.filePath), fileName);
  } catch (err) {
    console.error(err);
    res.status(500).send("Download failed");
  }
});

// Delete file
app.delete("/delete/:filename", async (req, res) => {
  try {
    const fileName = req.params.filename;
    const file = await File.findOne({ fileName });
    if (!file) return res.status(404).send("File not found");

    fs.unlinkSync(path.resolve(file.filePath));
    await File.deleteOne({ _id: file._id });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).send("Delete failed");
  }
});

// Rename file
app.put("/rename/:filename", async (req, res) => {
  try {
    const oldName = req.params.filename;
    const { newName } = req.body;
    const file = await File.findOne({ fileName: oldName });
    if (!file) return res.status(404).send("File not found");

    const oldPath = path.resolve(file.filePath);
    const newPath = path.join(path.dirname(oldPath), newName);

    fs.renameSync(oldPath, newPath);
    file.fileName = newName;
    file.filePath = newPath;
    await file.save();

    res.json({ success: true, file });
  } catch (err) {
    console.error(err);
    res.status(500).send("Rename failed");
  }
});

// Preview text files
app.get("/preview/:filename", async (req, res) => {
  try {
    const fileName = req.params.filename;
    const file = await File.findOne({ fileName });
    if (!file) return res.status(404).send("File not found");

    const ext = path.extname(fileName).toLowerCase();
    if ([".txt", ".json", ".md"].includes(ext)) {
      const content = fs.readFileSync(path.resolve(file.filePath), "utf-8");
      res.json({ content });
    } else {
      res.status(400).send("Preview not supported for this file type");
    }
  } catch (err) {
    console.error(err);
    res.status(500).send("Preview failed");
  }
});

app.listen(5000, () => console.log("Server running on http://localhost:5000"));
