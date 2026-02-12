# WhatsApp Template Setup Guide

## 📋 Overview

Your WhatsApp review bot now uses a professional, structured conversation flow:

1. **Initial greeting** (WhatsApp Template - requires approval)
2. **Ask for experience** (Regular message)
3. **Ask for rating & recommendation** (Regular message)
4. **Confirmation** (Regular message)
5. **Published confirmation with review link** (Regular message)

---

## 🎯 New Professional WhatsApp Template

### **Template Content (English)**

```
Hello {{1}},

Thank you for your recent purchase from {{2}}!

We'd love to hear about your experience. Your feedback helps us improve and assists other customers in making informed decisions.

Please reply to this message to share your thoughts.

Best regards,
{{2}} Team
```

### **Template Variables**
- `{{1}}` = Customer name (e.g., "John")
- `{{2}}` = Company name (e.g., "Kiyoh Avis")

---

## 🚀 How to Submit the Template for Approval

### **Step 1: Go to Twilio Console**

1. Navigate to: https://console.twilio.com/us1/develop/sms/content-editor
2. Click **"Create New Content"**

### **Step 2: Fill Out Template Details**

**Template Name:** `customer_feedback_request`  
**Language:** English  
**Category:** MARKETING (or UTILITY)

**Template Body:**
```
Hello {{1}},

Thank you for your recent purchase from {{2}}!

We'd love to hear about your experience. Your feedback helps us improve and assists other customers in making informed decisions.

Please reply to this message to share your thoughts.

Best regards,
{{2}} Team
```

**Variables:**
- Variable 1: Customer Name
- Variable 2: Company Name

### **Step 3: Submit for Approval**

1. Click **"Submit for Approval"**
2. Wait for WhatsApp/Meta to approve (usually 24-48 hours)
3. You'll receive an email when approved

### **Step 4: Get Your Template ID**

Once approved:
1. Go to Twilio Console → Content Editor
2. Find your approved template
3. Copy the **Template SID** (starts with `HX...`)
4. Update your `.env` file:
   ```
   WHATSAPP_TEMPLATE_ID=HXyour_new_template_sid
   ```

---

## 💬 Conversation Flow Example

### **1️⃣ Initial WhatsApp Template Message**
```
Hello Xeno,

Thank you for your recent purchase from Kiyoh Avis!

We'd love to hear about your experience. Your feedback helps us improve and assists other customers in making informed decisions.

Please reply to this message to share your thoughts.

Best regards,
Kiyoh Avis Team
```

### **2️⃣ Bot Asks for Experience**
```
Thank you for taking the time to share your feedback! 😊

We'd love to hear about your experience with Kiyoh Avis. Please tell us what you thought:
```

### **3️⃣ Customer Shares Experience**
```
"The service was excellent! The team was very helpful and the delivery was fast."
```

### **4️⃣ Bot Asks for Rating & Recommendation**
```
Thank you for sharing! 🙏

Now, we have two quick questions:

1️⃣ On a scale of 0-10, how would you rate your overall experience?

2️⃣ Would you recommend Kiyoh Avis to others? (Yes/No)
```

### **5️⃣ Customer Provides Rating & Recommendation**
```
"9/10 and yes I would recommend!"
```

### **6️⃣ Bot Sends Confirmation**
```
Perfect! Here's a summary of your review:

⭐ Rating: 9/10
📝 Review: "The service was excellent! The team was very helpful and the delivery was fast."
👍 Would recommend: Yes

Reply "YES" to submit, or "EDIT" to make changes.
```

### **7️⃣ Customer Confirms**
```
"YES"
```

### **8️⃣ Bot Publishes & Sends Confirmation with Link**
```
🎉 Thank you Xeno! Your review has been published successfully.

✨ Your feedback helps Kiyoh Avis improve their service and helps others make informed decisions.

📖 View your published review here:
https://www.kiyoh.com/reviews/1080586

Have a wonderful day! 🙏
```

---

## 🔧 Current Configuration

**Current Template ID:** `HX362719d8901161a5b6146fd016353869`  
**Current Template Content:**
```
Hey there,{{1}}

Thank you for ordering at {{2}}

We would love to hear your feedback :)
```

**✅ You can keep using this template** until the new one is approved, but the new template is more professional and clear.

---

## 📝 Key Improvements

✅ **Professional tone** - More formal and business-appropriate  
✅ **Clear call-to-action** - Explicitly asks customers to reply  
✅ **Value proposition** - Explains why feedback matters  
✅ **Structured flow** - Separates experience, rating, and recommendation  
✅ **Review link** - Customers can view their published review  
✅ **Better engagement** - Multi-step conversation keeps customers engaged  

---

## 🚨 Important Notes

1. **WhatsApp templates require approval** - You cannot change template text without Meta/WhatsApp approval
2. **Template messages can only be sent first** - After the customer replies, you can send regular messages
3. **24-hour session window** - After customer replies, you have 24 hours to send regular messages
4. **Keep current template active** - Don't delete your current approved template until the new one is approved

---

## 🔄 Switching to the New Template

Once your new template is approved:

1. Update `.env` file:
   ```bash
   WHATSAPP_TEMPLATE_ID=HXyour_new_template_sid
   ```

2. Redeploy the service:
   - Click **Deploy** button in the UI
   - Or use the command: `yarn build && deploy`

3. Test with a new customer

---

## 💡 Alternative: Use Current Template with New Flow

If you want to test immediately without waiting for approval, you can keep using your current template. The new conversation flow will still work:

- Current template sends greeting
- Bot immediately asks for experience
- Bot asks for rating & recommendation
- Bot sends confirmation with review link

The only difference is the initial greeting message is less professional.

---

## 📞 Need Help?

If you have questions about:
- **Template approval**: Contact Twilio support
- **Bot functionality**: Check the deployment logs
- **Kiyoh integration**: Verify your Kiyoh API credentials

---

**Last Updated:** February 12, 2026  
**Version:** 2.0 - Professional Multi-Step Flow
