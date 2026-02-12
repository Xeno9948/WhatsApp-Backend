import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

export interface ExtractedReview {
  rating: number | null;
  ratingConfidence: number;
  reviewText: string | null;
  oneLiner: string | null;
  recommendation: boolean | null;
  sentiment: 'positive' | 'negative' | 'neutral';
  needsClarification: boolean;
  clarificationNeeded: string | null;
}

@Injectable()
export class LlmService {
  private readonly logger = new Logger(LlmService.name);
  private readonly apiEndpoint = 'https://medici-holding.abacus.ai/v1/chat/completions';

  constructor(private configService: ConfigService) {}

  async extractReviewData(
    message: string,
    companyName: string,
  ): Promise<ExtractedReview> {
    try {
      const prompt = this.buildExtractionPrompt(message, companyName);
      const apiKey = this.configService.get<string>('ABACUSAI_API_KEY');

      if (!apiKey) {
        throw new Error('ABACUSAI_API_KEY is not configured');
      }

      this.logger.log(`Extracting review data from: "${message}"`);

      const response = await axios.post(
        this.apiEndpoint,
        {
          messages: [{ role: 'user', content: prompt }],
          response_format: { type: 'json_object' },
          temperature: 0.1,
          stream: false,
        },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
        },
      );

      const content = response.data.choices[0].message.content;
      const extracted = JSON.parse(content) as ExtractedReview;

      this.logger.log(
        `Extracted: rating=${extracted.rating}, sentiment=${extracted.sentiment}, needsClarification=${extracted.needsClarification}`,
      );

      // Infer rating from sentiment if not explicit
      if (!extracted.rating && extracted.sentiment) {
        extracted.rating = this.inferRatingFromSentiment(extracted.sentiment);
        extracted.ratingConfidence = Math.max(0.3, extracted.ratingConfidence);
        this.logger.log(
          `Inferred rating ${extracted.rating} from sentiment ${extracted.sentiment}`,
        );
      }

      return extracted;
    } catch (error) {
      this.logger.error(
        `Failed to extract review data: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  private buildExtractionPrompt(message: string, companyName: string): string {
    return `You are extracting review data from a customer's WhatsApp message.

Customer Message: "${message}"
Company Name: "${companyName}"

Extract the following (return JSON):
{
  "rating": <number 1-10 or null if not mentioned>,
  "ratingConfidence": <0-1, confidence in the rating extraction>,
  "reviewText": "<the review/comment text or null>",
  "oneLiner": "<short summary, max 100 chars>",
  "recommendation": <true/false/null based on whether customer would recommend>,
  "sentiment": "<positive/negative/neutral>",
  "needsClarification": <true if critical info is missing>,
  "clarificationNeeded": "<what info is missing, or null>"
}

Rules:
- If customer says "9 out of 10" or "9/10" → rating: 9
- If no explicit rating but positive sentiment → set rating to null but indicate sentiment
- "I would recommend" → recommendation: true
- "I wouldn't recommend" → recommendation: false
- If rating is unclear or missing, set needsClarification: true
- Extract the main review text as reviewText
- Create a concise oneLiner summary
- Always respond in JSON format

Example message: "Great service! 9/10, would definitely buy again!"
Example response: {"rating": 9, "ratingConfidence": 0.95, "reviewText": "Great service! Would definitely buy again!", "oneLiner": "Great service, would buy again", "recommendation": true, "sentiment": "positive", "needsClarification": false, "clarificationNeeded": null}`;
  }

  private inferRatingFromSentiment(sentiment: string): number {
    switch (sentiment) {
      case 'positive':
        return 8;
      case 'neutral':
        return 6;
      case 'negative':
        return 4;
      default:
        return 7;
    }
  }

  async generateClarificationMessage(
    extractedData: ExtractedReview,
    companyName: string,
  ): Promise<string> {
    try {
      const prompt = `Generate a friendly WhatsApp message asking the customer to provide missing information for their review.

Company: ${companyName}
What's missing: ${extractedData.clarificationNeeded}

The message should:
- Be concise and friendly
- Thank them for their feedback
- Politely ask for the missing info
- Be max 2-3 sentences

Respond with only the message text, no JSON.`;

      const apiKey = this.configService.get<string>('ABACUSAI_API_KEY');

      const response = await axios.post(
        this.apiEndpoint,
        {
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.7,
          stream: false,
        },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
        },
      );

      return response.data.choices[0].message.content.trim();
    } catch (error) {
      this.logger.error(
        `Failed to generate clarification message: ${error.message}`,
      );
      // Fallback message
      return `Thanks for your feedback! ${extractedData.clarificationNeeded || 'Could you please provide a bit more detail?'}`;
    }
  }
}