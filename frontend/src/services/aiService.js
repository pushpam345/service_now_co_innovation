import { USE_MOCK_API } from './config';
import { apiRequest } from './apiClient';

function delay(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

const rules = [
  {
    category: 'financial', subcategory: 'scholarship_delay', department: 'finance',
    pattern: /(?:scholarship|stipend|tuition fee|fee refund|fee reimbursement|financial aid)/i,
    evidence: /(?:scholarship|stipend|tuition fee|fee refund|fee reimbursement|financial aid)/i,
    priority: 'HIGH', confidence: 0.91,
  },
  {
    category: 'academic', subcategory: 'exam_registration', department: 'academic_affairs',
    pattern: /(?:exam(?:ination)? registration|exam form|exam fee|hall ticket|semester registration|course registration|registration.{0,18}blocked|exam.{0,18}blocked)/i,
    evidence: /(?:exam(?:ination)? registration|exam form|exam fee|hall ticket|semester registration|course registration|registration.{0,18}blocked|exam.{0,18}blocked)/i,
    priority: 'HIGH', confidence: 0.89,
  },
  {
    category: 'housing', subcategory: 'hostel_support', department: 'student_welfare',
    pattern: /(?:hostel|accommodation|room allocation|warden|residence)/i,
    evidence: /(?:hostel|accommodation|room allocation|warden|residence)/i,
    priority: 'MEDIUM', confidence: 0.86,
  },
  {
    category: 'wellbeing', subcategory: 'wellbeing_support', department: 'student_wellbeing',
    pattern: /(?:stress|anxious|anxiety|overwhelmed|mental health|emotional support|wellbeing)/i,
    evidence: /(?:stress|anxious|anxiety|overwhelmed|mental health|emotional support|wellbeing)/i,
    priority: 'HIGH', confidence: 0.82, humanReview: true,
  },
  {
    category: 'physical health', subcategory: 'health_support', department: 'health_services',
    pattern: /(?:doctor|medical|health centre|health center|injury|illness|sick|medicine)/i,
    evidence: /(?:doctor|medical|health centre|health center|injury|illness|sick|medicine)/i,
    priority: 'MEDIUM', confidence: 0.82, humanReview: true,
  },
  {
    category: 'accessibility', subcategory: 'accessibility_support', department: 'accessibility_services',
    pattern: /(?:accessibility|accessible|disability|accommodation for|assistive)/i,
    evidence: /(?:accessibility|accessible|disability|accommodation for|assistive)/i,
    priority: 'MEDIUM', confidence: 0.84, humanReview: true,
  },
  {
    category: 'career', subcategory: 'career_guidance', department: 'career_services',
    pattern: /(?:placement|internship|career guidance|resume|recruitment|job opportunity)/i,
    evidence: /(?:placement|internship|career guidance|resume|recruitment|job opportunity)/i,
    priority: 'MEDIUM', confidence: 0.85,
  },
  {
    category: 'grievance', subcategory: 'student_grievance', department: 'student_grievance_cell',
    pattern: /(?:complaint|harassment|discrimination|unfair treatment|grievance|bullying)/i,
    evidence: /(?:complaint|harassment|discrimination|unfair treatment|grievance|bullying)/i,
    priority: 'HIGH', confidence: 0.83, humanReview: true,
  },
  {
    category: 'international student support', subcategory: 'international_support', department: 'international_relations',
    pattern: /(?:visa|passport|international student|foreign student|immigration)/i,
    evidence: /(?:visa|passport|international student|foreign student|immigration)/i,
    priority: 'MEDIUM', confidence: 0.84,
  },
  {
    category: 'peer support', subcategory: 'peer_support', department: 'student_welfare',
    pattern: /(?:peer support|student club|peer mentor|student community)/i,
    evidence: /(?:peer support|student club|peer mentor|student community)/i,
    priority: 'LOW', confidence: 0.8,
  },
];

function buildDemoAnalysis(message) {
  const urgentSafety = /\b(?:kill\s+myself|end\s+my\s+life|suicid(?:e|al)|hurt\s+myself|self[\s-]?harm|do\s+not\s+want\s+to\s+live|don'?t\s+want\s+to\s+live|hurt\s+someone|immediate\s+danger|overdos(?:e|ing))\b/i.test(message);
  if (urgentSafety) {
    return {
      requires_clarification: false,
      clarification_question: null,
      summary: 'Student message contains urgent safety language requiring immediate human review.',
      urgent_help_required: true,
      analysis_mode: 'safety_gateway',
      concerns: [
        {
          id: `draft-${Date.now()}-urgent`,
          category: 'wellbeing',
          subcategory: 'urgent_safety_review',
          priority_recommendation: 'URGENT',
          confidence: 0.99,
          recommended_department_key: 'student_wellbeing',
          evidence: [message.trim().slice(0, 120)],
          requires_human_review: true,
        },
      ],
      demo_mode: true,
    };
  }

  const concerns = rules
    .filter((rule) => rule.pattern.test(message))
    .map((rule, index) => {
      const match = message.match(rule.evidence);
      const urgentLanguage = /(?:today|tomorrow|deadline|urgent|immediately|blocked)/i.test(message);
      return {
        id: `draft-${Date.now()}-${index}`,
        category: rule.category,
        subcategory: rule.subcategory,
        priority_recommendation: urgentLanguage ? 'HIGH' : rule.priority,
        confidence: rule.confidence,
        recommended_department_key: rule.department,
        evidence: match ? [match[0]] : [],
        requires_human_review: Boolean(rule.humanReview),
      };
    });

  const requiresClarification = concerns.length === 0 || message.trim().length < 22;
  if (concerns.length === 0) {
    concerns.push({
      id: `draft-${Date.now()}-general`,
      category: 'general',
      subcategory: 'general_support',
      priority_recommendation: 'MEDIUM',
      confidence: 0.56,
      recommended_department_key: 'student_support',
      evidence: [],
      requires_human_review: true,
    });
  }

  const cleanSummary = message.trim().replace(/\s+/g, ' ');
  return {
    requires_clarification: requiresClarification,
    clarification_question: requiresClarification
      ? 'Could you share a little more detail about what happened and what support would help you move forward?'
      : null,
    summary: cleanSummary.length > 145 ? `${cleanSummary.slice(0, 142)}…` : cleanSummary,
    concerns,
    demo_mode: true,
  };
}

export async function analyzeConcern(message, token) {
  if (!message?.trim()) throw new Error('Please describe your concern before continuing.');
  if (message.length > 2000) throw new Error('Please keep your description under 2,000 characters.');

  if (!USE_MOCK_API) {
    // Response must follow the AI contract in the UniCare project brief.
    const response = await apiRequest('/api/ai/analyze', { method: 'POST', body: { message }, token });
    if (!response || !Array.isArray(response.concerns)) {
      throw new Error('The AI service returned an unexpected response. Please check the agreed AI response schema.');
    }
    return {
      ...response,
      concerns: response.concerns.map((concern, index) => ({
        ...concern,
        id: concern.id || `api-concern-${Date.now()}-${index}`,
      })),
    };
  }

  await delay(1050);
  return buildDemoAnalysis(message);
}
