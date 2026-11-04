function generateInsights(companyName, segment, recentAnalyses) {
  const segLower = (segment || 'general').toLowerCase();

  const platformSuggestions = {
    fashion: ['Instagram', 'Pinterest', 'TikTok', 'Facebook'],
    food: ['Instagram', 'Facebook', 'TikTok', 'Google Display'],
    technology: ['LinkedIn', 'Twitter', 'Google Display', 'YouTube'],
    health: ['Facebook', 'Google Display', 'Instagram', 'LinkedIn'],
    education: ['LinkedIn', 'Google Display', 'Facebook', 'YouTube'],
    entertainment: ['Instagram', 'TikTok', 'Twitter', 'YouTube'],
    finance: ['LinkedIn', 'Google Display', 'Twitter', 'Facebook'],
    travel: ['Instagram', 'Pinterest', 'Facebook', 'Google Display'],
    ecommerce: ['Instagram', 'Facebook', 'Google Display', 'Pinterest'],
    b2b: ['LinkedIn', 'Google Display', 'Twitter', 'Facebook'],
    real_estate: ['Facebook', 'Google Display', 'Instagram', 'LinkedIn'],
    home: ['Pinterest', 'Instagram', 'Facebook', 'Google Display']
  };

  const contentSuggestions = {
    fashion: ['Behind-the-scenes lookbook shoots', 'Styling tips and outfit grids', 'User-generated content campaigns', 'Influencer collaboration reels'],
    food: ['Recipe tutorial videos', 'Chef spotlight stories', 'Customer review highlights', 'Seasonal menu reveals'],
    technology: ['Product demo walkthroughs', 'Thought leadership articles', 'Customer case studies', 'Tech tip carousels'],
    health: ['Wellness tip infographics', 'Patient success stories', 'Expert Q&A sessions', 'Health challenge campaigns'],
    education: ['Course preview snippets', 'Student testimonials', 'Faculty spotlight posts', 'Career guidance webinars'],
    entertainment: ['Teaser trailers and clips', 'Artist spotlight features', 'Fan engagement polls', 'Event countdown stories'],
    finance: ['Market update briefs', 'Investment tip threads', 'Financial literacy carousels', 'Product comparison guides'],
    travel: ['Destination highlight reels', 'Traveler story features', 'Seasonal deal promotions', 'Packing guide infographics'],
    ecommerce: ['Product showcase reels', 'Flash sale announcements', 'Customer unboxing videos', 'Size guide and fit tips'],
    b2b: ['Whitepaper summaries', 'Client success case studies', 'Industry trend reports', 'Webinar registrations'],
    real_estate: ['Virtual property tours', 'Neighborhood spotlights', 'Market trend reports', 'Buyer tip infographics'],
    home: ['Room makeover before/afters', 'DIY project tutorials', 'Product styling tips', 'Seasonal decor inspiration']
  };

  const timeSuggestions = {
    fashion: 'Post between 6-9 PM on weekdays and 10 AM-2 PM on weekends for maximum fashion audience engagement.',
    food: 'Post during lunch hours (11 AM-1 PM) and dinner time (6-8 PM) when food content gets peak engagement.',
    technology: 'Share content during business hours (9 AM-5 PM) Tuesday-Thursday for optimal B2B tech engagement.',
    health: 'Post wellness content early morning (6-8 AM) and evening (7-9 PM) when health-conscious audiences are most active.',
    education: 'Share educational content weekday mornings (8-10 AM) when professionals and students are seeking knowledge.',
    entertainment: 'Post entertainment content evenings (7-11 PM) and weekends when audiences seek leisure content.',
    finance: 'Share financial content during market hours (9 AM-4 PM) weekdays when investors are most engaged.',
    travel: 'Post travel content Thursday-Sunday evenings when people plan weekend trips and vacations.',
    ecommerce: 'Post product content 12-2 PM and 7-9 PM for maximum shopping engagement across demographics.',
    b2b: 'Share B2B content Tuesday-Thursday 8-10 AM when decision-makers start their workday.',
    real_estate: 'Post property content Saturday-Sunday mornings when potential buyers browse listings.',
    home: 'Share home content weekday evenings (6-9 PM) and weekend mornings when people think about home projects.'
  };

  const competitorSuggestions = {
    fashion: ['Analyze Nike\'s visual storytelling approach', 'Study Zara\'s minimalist aesthetic consistency', 'Review H&M\'s seasonal campaign strategies'],
    food: ['Study Dominos\' promotional consistency', 'Analyze McDonald\'s global brand adaptation', 'Review Starbucks\' seasonal campaign patterns'],
    technology: ['Study Apple\'s product launch strategies', 'Analyze Google\'s search-first approach', 'Review Microsoft\'s B2B content strategy'],
    health: ['Study Johnson & Johnson\'s trust-building content', 'Analyze Pfizer\'s educational approach', 'Review CVS\'s wellness campaign consistency'],
    education: ['Study Coursera\'s content marketing', 'Analyze Udemy\'s promotional strategies', 'Review Khan Academy\'s brand consistency'],
    entertainment: ['Study Netflix\'s social media engagement', 'Analyze Spotify\'s personalized campaigns', 'Review Disney\'s cross-platform storytelling'],
    finance: ['Study Goldman Sachs\' thought leadership', 'Analyze Robinhood\'s millennial approach', 'Review American Express\' premium positioning'],
    travel: ['Study Airbnb\'s visual storytelling', 'Analyze Booking.com\'s conversion strategies', 'Review Marriott\'s loyalty marketing'],
    ecommerce: ['Study Amazon\'s product showcase tactics', 'Analyze Shopify\'s merchant success stories', 'Review Flipkart\'s festival campaigns'],
    b2b: ['Study Salesforce\'s thought leadership', 'Analyze HubSpot\'s inbound marketing', 'Review Slack\'s product-led growth content'],
    real_estate: ['Study Zillow\'s market content strategy', 'Analyze Redfin\'s local market reports', 'Review Keller Williams\' agent branding'],
    home: ['Study IKEA\'s catalog consistency', 'Analyze Wayfair\'s room styling approach', 'Review Havells\' product showcase strategy']
  };

  const bestPlatforms = platformSuggestions[segLower] || platformSuggestions.ecommerce;
  const contentIdeas = contentSuggestions[segLower] || contentSuggestions.ecommerce;
  const timing = timeSuggestions[segLower] || timeSuggestions.ecommerce;
  const competitors = competitorSuggestions[segLower] || competitorSuggestions.ecommerce;

  const ctrCount = recentAnalyses.filter(a => a.analysisType === 'ctr').length;
  const brandCount = recentAnalyses.filter(a => a.analysisType === 'brand_consistency').length;

  const campaignStrategy = ctrCount > 0
    ? `Based on ${ctrCount} previous CTR analyses, ${companyName} should focus on ${bestPlatforms[0]} and ${bestPlatforms[1]} for maximum campaign effectiveness in the ${segment} segment.`
    : `${companyName} should start with ${bestPlatforms[0]} and ${bestPlatforms[1]} campaigns. These platforms show the strongest performance metrics for the ${segment} industry.`;

  return {
    companyName,
    segment,
    best_platforms: bestPlatforms,
    competitor_suggestions: competitors,
    content_direction: contentIdeas,
    suggested_posting_time: timing,
    campaign_strategy: campaignStrategy,
    generatedAt: new Date().toISOString()
  };
}

module.exports = { generateInsights };
