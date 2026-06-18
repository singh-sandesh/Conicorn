"""Default onboarding form template (agency can fully customise this)."""

DEFAULT_WELCOME = "Welcome aboard! Please fill in a few details so we can start running ads for you. It takes ~5 minutes."

DEFAULT_FIELDS = [
    # section: Business
    {"id": "industry", "label": "Industry / Vertical", "type": "text", "section": "Business",
     "required": True, "maps_to": "client.industry", "placeholder": "D2C Skincare, EdTech…"},
    {"id": "website", "label": "Website URL", "type": "url", "section": "Business",
     "required": False, "maps_to": "client.website_url", "placeholder": "https://"},
    {"id": "contact_email", "label": "Primary contact email", "type": "email", "section": "Business",
     "required": True, "maps_to": "client.contact_email", "placeholder": "founder@brand.com"},
    {"id": "contact_phone", "label": "WhatsApp / phone number", "type": "tel", "section": "Business",
     "required": True, "maps_to": "client.contact_phone", "placeholder": "+91 98765 43210"},
    # section: Ad Accounts
    {"id": "meta_account", "label": "Meta Ad Account ID", "type": "text", "section": "Ad Accounts",
     "required": False, "maps_to": "channel.META_ADS", "placeholder": "act_123456789"},
    {"id": "instagram", "label": "Instagram handle", "type": "text", "section": "Ad Accounts",
     "required": False, "maps_to": "channel.INSTAGRAM", "placeholder": "@yourbrand"},
    {"id": "google_ads", "label": "Google Ads Customer ID", "type": "text", "section": "Ad Accounts",
     "required": False, "maps_to": "channel.GOOGLE_ADS", "placeholder": "123-456-7890"},
    {"id": "shopify", "label": "Shopify store URL", "type": "url", "section": "Ad Accounts",
     "required": False, "maps_to": "channel.SHOPIFY", "placeholder": "yourbrand.myshopify.com"},
    # section: Brand & Products
    {"id": "product_summary", "label": "What do you sell? (brand summary)", "type": "textarea",
     "section": "Brand & Products", "required": True, "maps_to": "brand_voice.product_summary"},
    {"id": "pricing_info", "label": "Pricing details", "type": "textarea",
     "section": "Brand & Products", "required": False, "maps_to": "brand_voice.pricing_info"},
    {"id": "faqs", "label": "Top customer FAQs", "type": "textarea",
     "section": "Brand & Products", "required": False, "maps_to": "brand_voice.faqs"},
    {"id": "tone", "label": "Preferred tone of voice", "type": "text",
     "section": "Brand & Products", "required": False, "maps_to": "brand_voice.tone",
     "placeholder": "Warm, premium, never pushy"},
    {"id": "objections", "label": "Common objections & how to handle them", "type": "textarea",
     "section": "Brand & Products", "required": False, "maps_to": "brand_voice.objections"},
    {"id": "shipping_info", "label": "Shipping & returns policy", "type": "textarea",
     "section": "Brand & Products", "required": False, "maps_to": "brand_voice.shipping_info"},
]

MAP_OPTIONS = [
    {"value": "", "label": "— Store as detail only —"},
    {"value": "client.industry", "label": "Client → Industry"},
    {"value": "client.website_url", "label": "Client → Website"},
    {"value": "client.contact_email", "label": "Client → Contact email"},
    {"value": "client.contact_phone", "label": "Client → Contact phone"},
    {"value": "channel.META_ADS", "label": "Channel → Meta Ads"},
    {"value": "channel.INSTAGRAM", "label": "Channel → Instagram"},
    {"value": "channel.FACEBOOK_MESSENGER", "label": "Channel → Messenger"},
    {"value": "channel.GOOGLE_ADS", "label": "Channel → Google Ads"},
    {"value": "channel.SHOPIFY", "label": "Channel → Shopify"},
    {"value": "channel.WHATSAPP", "label": "Channel → WhatsApp"},
    {"value": "brand_voice.product_summary", "label": "Brand Voice → Product summary"},
    {"value": "brand_voice.pricing_info", "label": "Brand Voice → Pricing"},
    {"value": "brand_voice.faqs", "label": "Brand Voice → FAQs"},
    {"value": "brand_voice.tone", "label": "Brand Voice → Tone"},
    {"value": "brand_voice.objections", "label": "Brand Voice → Objections"},
    {"value": "brand_voice.shipping_info", "label": "Brand Voice → Shipping"},
]
