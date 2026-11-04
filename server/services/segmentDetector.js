const detectSegment = (companyName, website) => {
  const name = (companyName || '').toLowerCase();
  const site = (website || '').toLowerCase();
  const combined = `${name} ${site}`;

  const segmentRules = [
    {
      segment: 'Fashion',
      keywords: ['fashion', 'clothing', 'apparel', 'wear', 'style', 'textile', 'garment', 'boutique', 'nike', 'adidas', 'zara', 'h&m', 'puma']
    },
    {
      segment: 'Food',
      keywords: ['food', 'restaurant', 'cafe', 'kitchen', 'dining', 'recipe', 'cook', 'dominos', 'mcdonald', 'pizza', 'burger', 'lays', 'snack']
    },
    {
      segment: 'Technology',
      keywords: ['tech', 'software', 'app', 'digital', 'cloud', 'ai', 'data', 'cyber', 'code', 'google', 'microsoft', 'apple', 'spotify']
    },
    {
      segment: 'Health',
      keywords: ['health', 'medical', 'pharma', 'hospital', 'clinic', 'wellness', 'fitness', 'care', 'medicine', 'drug', 'bio']
    },
    {
      segment: 'Finance',
      keywords: ['finance', 'bank', 'invest', 'money', 'payment', 'fintech', 'insurance', 'trading', 'stock', 'credit', 'loan']
    },
    {
      segment: 'Education',
      keywords: ['education', 'school', 'college', 'university', 'learn', 'course', 'training', 'academy', 'study', 'edtech']
    },
    {
      segment: 'Entertainment',
      keywords: ['entertainment', 'gaming', 'music', 'movie', 'film', 'media', 'stream', 'spotify', 'netflix', 'disney']
    },
    {
      segment: 'Travel',
      keywords: ['travel', 'tour', 'hotel', 'flight', 'booking', 'trip', 'vacation', 'airline', 'resort', 'airbnb']
    },
    {
      segment: 'E-Commerce',
      keywords: ['ecommerce', 'e-commerce', 'shop', 'store', 'market', 'retail', 'buy', 'sell', 'amazon', 'flipkart']
    },
    {
      segment: 'B2B',
      keywords: ['b2b', 'enterprise', 'business', 'saas', 'solution', 'service', 'consulting', 'agency']
    },
    {
      segment: 'Real Estate',
      keywords: ['real estate', 'property', 'housing', 'construction', 'builder', 'realtor', 'home', 'estate', 'havells']
    },
    {
      segment: 'Home',
      keywords: ['home', 'furniture', 'decor', 'interior', 'appliance', 'kitchen', 'bath']
    }
  ];

  for (const rule of segmentRules) {
    for (const keyword of rule.keywords) {
      if (combined.includes(keyword)) {
        return rule.segment;
      }
    }
  }

  return 'General';
};

module.exports = { detectSegment };
