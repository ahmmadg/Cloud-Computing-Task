/**
 * Mock Realtime Database snapshot for local UI development & review.
 * Mirrors the exact "links" node structure agreed with Android (Part a),
 * plus one plain string URL entry to verify defensive parsing.
 */

export function createInitialMockLinks() {
  const now = Date.now();
  const min = 60 * 1000;
  const hour = 60 * min;

  return {
    "-OFdemo01PdfReport": {
      id: "-OFdemo01PdfReport",
      fileName: "Cloud_Architecture_Report.pdf",
      contentType: "application/pdf",
      sizeBytes: 1482930,
      downloadUrl: "https://example.com/mock-storage/Cloud_Architecture_Report.pdf",
      uploadedAt: now - 14 * min
    },
    "-OFdemo02ImgBanner": {
      id: "-OFdemo02ImgBanner",
      fileName: "product_headphones_photo.jpg",
      contentType: "image/jpeg",
      sizeBytes: 428120,
      downloadUrl: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&auto=format&fit=crop&q=80",
      uploadedAt: now - 2 * hour
    },
    "-OFdemo03ZipBackup": {
      id: "-OFdemo03ZipBackup",
      fileName: "lab_submission_assets.zip",
      contentType: "application/zip",
      sizeBytes: 5839200,
      downloadUrl: "https://example.com/mock-storage/lab_submission_assets.zip",
      uploadedAt: now - 5 * hour
    },
    "-OFdemo04AudioNote": {
      id: "-OFdemo04AudioNote",
      fileName: "team_demo_voice_note.mp3",
      contentType: "audio/mpeg",
      sizeBytes: 912440,
      downloadUrl: "https://example.com/mock-storage/team_demo_voice_note.mp3",
      uploadedAt: now - 26 * hour
    },
    "-OFdemo05DocNotes": {
      id: "-OFdemo05DocNotes",
      fileName: "Meeting_Notes_Task_4_5.docx",
      contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      sizeBytes: 86420,
      downloadUrl: "https://example.com/mock-storage/Meeting_Notes_Task_4_5.docx",
      uploadedAt: now - 48 * hour
    },
    // Raw URL string format (tests fallback compatibility if stored directly under /links/{key})
    "-OFdemo06RawString": "https://firebasestorage.googleapis.com/v0/b/cloud-computing-task-56aa8.firebasestorage.app/o/uploads%2Fabc123_presentation_slides.pptx?alt=media"
  };
}
