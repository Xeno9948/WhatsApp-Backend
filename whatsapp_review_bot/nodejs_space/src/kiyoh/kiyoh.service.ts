import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../common/database/prisma.service';
import { CryptoService } from '../common/crypto/crypto.service';
import axios from 'axios';
import FormData from 'form-data';

export interface QuestionnaireQuestion {
  questionId: number;
  questionTypeEnum: 'INT' | 'TEXT' | 'BOOLEAN' | 'SELECT' | 'SELECT_LIST' | 'FILTER' | 'DIVIDER';
  question: string;
  required: boolean;
  questionGroupEnum: string;
  orderId: number;
}

export interface ReviewSubmissionData {
  rating: number;
  reviewText: string;
  oneLiner: string;
  recommendation: boolean;
  customerName: string;
  customerCity: string;
  customerEmail: string;
  locale: string;
}

export interface SubmissionResult {
  success: boolean;
  response?: any;
  error?: string;
}

@Injectable()
export class KiyohService {
  private readonly logger = new Logger(KiyohService.name);

  constructor(
    private prisma: PrismaService,
    private crypto: CryptoService,
  ) {}

  private getBaseUrl(platform: string): string {
    return platform === 'kiyoh'
      ? 'https://www.kiyoh.com'
      : 'https://www.klantenvertellen.nl';
  }

  async getCredentials(clientId: string, locationId: string) {
    const credentials = await this.prisma.clientKiyohCredential.findFirst({
      where: {
        clientId,
        locationId,
        isActive: true,
      },
    });

    if (!credentials) {
      throw new Error(`No Kiyoh credentials found for client ${clientId} and location ${locationId}`);
    }

    const apiToken = this.crypto.decrypt(credentials.apiTokenEncrypted);

    return {
      platform: credentials.platform,
      locationId: credentials.locationId,
      apiToken,
      tenantId: credentials.tenantId,
    };
  }

  async getQuestionnaire(
    clientId: string,
    locationId: string,
    locale: string,
  ): Promise<QuestionnaireQuestion[]> {
    try {
      // Check cache first
      const cached = await this.prisma.questionnaireCache.findFirst({
        where: {
          clientId,
          locationId,
          locale,
          expiresAt: { gt: new Date() },
        },
      });

      if (cached) {
        this.logger.log(`Using cached questionnaire for ${locationId}`);
        return cached.questionnaire as unknown as QuestionnaireQuestion[];
      }

      // Fetch from Kiyoh
      this.logger.log(`Fetching questionnaire for ${locationId} from Kiyoh API`);
      const credentials = await this.getCredentials(clientId, locationId);
      const baseUrl = this.getBaseUrl(credentials.platform);

      const response = await axios.get(
        `${baseUrl}/v1/publication/question/${locationId}`,
        {
          params: { locale },
          headers: {
            'X-Publication-Api-Token': credentials.apiToken,
            'Content-Type': 'application/json',
          },
        },
      );

      const questions = response.data.questions as QuestionnaireQuestion[];

      // Cache the questionnaire
      await this.prisma.questionnaireCache.upsert({
        where: {
          clientId_locationId_locale: {
            clientId,
            locationId,
            locale,
          },
        },
        create: {
          clientId,
          locationId,
          locale,
          questionnaire: questions as any,
          questionsMap: this.buildQuestionsMap(questions) as any,
        },
        update: {
          questionnaire: questions as any,
          questionsMap: this.buildQuestionsMap(questions) as any,
          fetchedAt: new Date(),
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
        },
      });

      return questions;
    } catch (error) {
      this.logger.error(
        `Failed to fetch questionnaire: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  private buildQuestionsMap(questions: QuestionnaireQuestion[]): Record<string, number> {
    const map: Record<string, number> = {};
    for (const q of questions) {
      map[q.questionGroupEnum] = q.questionId;
    }
    return map;
  }

  async submitReview(
    clientId: string,
    locationId: string,
    data: ReviewSubmissionData,
  ): Promise<SubmissionResult> {
    try {
      const questions = await this.getQuestionnaire(
        clientId,
        locationId,
        data.locale,
      );
      const credentials = await this.getCredentials(clientId, locationId);

      // Build the submission payload
      const payload = {
        questions: questions.map((q) => ({
          questionId: q.questionId,
          questionTypeEnum: q.questionTypeEnum,
          question: q.question,
          required: q.required,
          questionGroupEnum: q.questionGroupEnum,
          orderId: q.orderId,
          rating: this.getRatingForQuestion(q, data),
        })),
        name: data.customerName,
        city: data.customerCity,
        locale: data.locale,
        email: data.customerEmail,
        agreementFulfilled: true,
      };

      // Submit via multipart/form-data
      const formData = new FormData();
      formData.append('data', JSON.stringify(payload));

      const baseUrl = this.getBaseUrl(credentials.platform);

      const response = await axios.post(
        `${baseUrl}/v1/publication/review/${locationId}`,
        formData,
        {
          headers: {
            'X-Publication-Api-Token': credentials.apiToken,
            ...formData.getHeaders(),
          },
        },
      );

      this.logger.log(`Review submitted successfully for ${locationId}`);

      return { success: true, response: response.data };
    } catch (error) {
      this.logger.error(
        `Failed to submit review: ${error.message}`,
        error.stack,
      );
      return {
        success: false,
        error: error.response?.data || error.message,
      };
    }
  }

  private getRatingForQuestion(
    question: QuestionnaireQuestion,
    data: ReviewSubmissionData,
  ): number | string | boolean {
    switch (question.questionGroupEnum) {
      case 'DEFAULT_OVERALL':
        return data.rating;
      case 'DEFAULT_ONELINER':
        return data.oneLiner;
      case 'DEFAULT_OPINION':
        return data.reviewText;
      case 'DEFAULT_RECOMMEND':
        return data.recommendation;
      default:
        // For custom questions, return neutral/empty
        return question.questionTypeEnum === 'INT' ? 7 : '';
    }
  }

  generateReviewPageLink(
    platform: string,
    locationId: string,
  ): string {
    const baseUrl = this.getBaseUrl(platform);
    return `${baseUrl}/reviews/${locationId}`;
  }

  generateInviteLink(
    platform: string,
    locationId: string,
    companyName: string,
    params: {
      language: string;
      name?: string;
      email?: string;
      city?: string;
      referenceCode?: string;
    },
  ): string {
    const baseUrl = this.getBaseUrl(platform);
    const url = new URL(
      `${baseUrl}/invite-link/${locationId}/${encodeURIComponent(companyName)}`,
    );

    url.searchParams.set('lang', params.language);
    if (params.name) url.searchParams.set('name', params.name);
    if (params.email) url.searchParams.set('email', params.email);
    if (params.city) url.searchParams.set('city', params.city);
    if (params.referenceCode)
      url.searchParams.set('reference_code', params.referenceCode);

    return url.toString();
  }
}