/**
 * Base Abstract Contract for OCR / Document Extraction Providers.
 * Production integrations (AWS Textract, Google Cloud Document AI, Azure Form Recognizer)
 * will implement this contract.
 */
export class OcrProvider {
  /**
   * Provider identifier name
   */
  get name() {
    return 'BaseOcrProvider';
  }

  /**
   * Whether this provider produces real or simulated extractions
   */
  get isSimulated() {
    return false;
  }

  /**
   * Whether this provider is configured with live credentials
   */
  get isConfigured() {
    return false;
  }

  /**
   * Extract clinical parameters from a medical report file (PDF / Image).
   * @param {File|Blob} file 
   * @param {Object} options
   */
  async extractReportData(file, options = {}) {
    throw new Error('extractReportData must be implemented by subclass.');
  }
}

export default OcrProvider;
