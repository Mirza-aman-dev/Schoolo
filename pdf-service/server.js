const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { processPDF } = require('./parser');

const app = express();
const port = 3000;

app.use(cors());

// Configure multer for memory storage
const upload = multer({ storage: multer.memoryStorage() });

app.post('/api/parse-pdf', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    console.log(`Received PDF upload: ${req.file.originalname} (${req.file.size} bytes)`);

    // The file buffer is immediately available in memory, no base64 parsing overhead!
    const pdfBuffer = req.file.buffer;

    // Run the pipeline
    const result = await processPDF(pdfBuffer);

    console.log(`Successfully processed ${req.file.originalname}`);
    res.json(result);

  } catch (error) {
    console.error('PDF Parsing Error:', error);
    res.status(500).json({ error: 'Failed to process PDF', details: error.message });
  }
});

app.listen(port, () => {
  console.log(`PDF Service running at http://localhost:${port}`);
});
