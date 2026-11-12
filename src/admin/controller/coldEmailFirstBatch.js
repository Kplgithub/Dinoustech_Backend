// The first 7 cold emails, sent on 2026-11-02 from kapil@dinoustech.com
// (before the Cold Email Manager existed). Used to fill the list and the
// email text for these rows. Text copied from Gmail Sent.
const SIGN = '\n\nKapil\nDinoustech | https://dinoustech.com | +91 95495 81582\n\nNot relevant? Just reply "no" and I won\'t follow up.';
const GMAIL = (id) => `https://mail.google.com/mail/?authuser=kapil@dinoustech.com#all/${id}`;

module.exports = [
  {
    company: 'ReplyAll', contactName: 'Rushabh Sanghavi', role: 'Founder', segment: 'B', email: 'contact@replyall.in',
    subject: "replyall's repeat orders",
    gmailLink: GMAIL('1a19bcd4382979de'),
    emailBody: "Hi Rushabh,\n\nCongrats on the ₹9.7 Cr round from Sadev Ventures and Atom XVII. Performance clothing has a great repeat loop (once a commuter finds trousers that don't wrinkle, they buy three more), and your own app is where that loop gets cheaper than paid ads.\n\nWe're Dinoustech, a Jaipur product team with 450+ projects delivered. We build D2C apps with one-tap reorder, saved sizes, loyalty and a WhatsApp/AI order bot. Fixed price, live in 6-8 weeks.\n\nOpen to a quick 15-min call?" + SIGN,
  },
  {
    company: 'Jagruti Rehabilitation Centre', contactName: 'Amar Shinde', role: 'Founder', segment: 'B', email: 'info@jagrutirehab.org',
    subject: "saving jagruti's staff hours",
    gmailLink: GMAIL('1a19bcd4710e2d6f'),
    emailBody: "Hi Amar,\n\nCongrats on the ₹28 Cr Series A led by Alkemi. As you add centres, family questions (visit times, progress updates, fees) and admission enquiries usually land on phones and WhatsApp, and that eats hours of staff time every week.\n\nWe're Dinoustech, a Jaipur product team with 450+ projects delivered. We build simple custom apps for this: a family app with updates and visit booking, a CRM for enquiries, and an assistant that answers common questions 24/7. Fixed price, live in 6-8 weeks.\n\nOpen to a quick 15-min call to see where it would save your team the most time?" + SIGN,
  },
  {
    company: 'Maasi', contactName: 'Aashu Manchali', role: 'Co-founder', segment: 'C', email: 'care@maasi.in',
    subject: "quick idea for maasi's apps",
    gmailLink: GMAIL('1a19bcd4ab884faf'),
    emailBody: "Hi Aashu,\n\nCongrats on the ₹6 Cr pre-seed from Better Capital and Antler. In childcare, trust is the product, and that usually means three apps at once: one for parents, one for caregivers, and an ops panel for verification, scheduling and live check-ins.\n\nWe're Dinoustech, a product team in Jaipur with 450+ projects delivered. We've built ready modules for on-demand apps (booking, live tracking, payments, ratings, admin), so we can launch your version in about 60 days at a fixed price.\n\nOpen to a quick 15-min call to see if it fits your plan?" + SIGN,
  },
  {
    company: 'Docterz', contactName: 'Dr Atish Laddad', role: 'Founder', segment: 'A', email: 'admin@docterz.in',
    subject: 'extra build capacity for docterz',
    gmailLink: GMAIL('1a19bce72e5be08a'),
    emailBody: "Hi Dr Laddad,\n\nCongrats on the ₹5 Cr round, and on having doctors who use Docterz invest in it. That says a lot about the product.\n\nWith new money, the roadmap usually grows faster than the team: a patient app, AI notes, WhatsApp reminders. We're Dinoustech, a product team from Jaipur with 450+ projects delivered. We work as an extra build team for health-tech startups, at a fixed price per module, so your core team stays on the main product.\n\nOpen to a 15-min call to see if there's a module we could take off your plate?" + SIGN,
  },
  {
    company: 'Hunar.AI', contactName: 'Krishna Khandelwal', role: 'Co-founder & CEO', segment: 'A', email: 'contact@hunar.ai',
    subject: "hunar's next modules",
    gmailLink: GMAIL('1a19bce76f402a41'),
    emailBody: "Hi Krishna,\n\nCongrats on the ₹40 Cr Series A led by Blume. Voice AI for frontline hiring in 20+ languages is a big build, and after a round the roadmap usually grows faster than the team: client dashboards, onboarding and training apps, new integrations.\n\nWe're Dinoustech, a product team from Jaipur with 450+ projects delivered. We take fixed-scope modules off a startup's roadmap at a fixed price, live in 6-8 weeks, so your core team stays focused on the AI.\n\nWorth a 15-min call to see if there's a module we could take off your plate?" + SIGN,
  },
  {
    company: 'Mesa School of Business', contactName: 'Ankit Agarwal', role: 'Co-founder', segment: 'B', email: 'info@mesaschool.co',
    subject: "mesa's new programmes",
    gmailLink: GMAIL('1a19bce79d8c3d13'),
    emailBody: "Hi Ankit,\n\nCongrats on the ₹110 Cr round co-led by Dharana and Elevation. New programmes and AI in the curriculum usually need new tools too: an admissions CRM, a student app for cohorts and projects, and a portal for startup partners and placements.\n\nWe're Dinoustech, a product team from Jaipur with 450+ projects delivered. We build tools like these at a fixed price, live in 6-8 weeks.\n\nOpen to a quick 15-min call to see which one would help most this year?" + SIGN,
  },
  {
    company: 'The Pant Project', contactName: 'Dhruv Toshniwal', role: 'Founder & CEO', segment: 'B', email: 'contact@pantproject.com',
    subject: "pant project's 150 stores",
    gmailLink: GMAIL('1a19bce802f4d5ab'),
    emailBody: "Hi Dhruv,\n\nCongrats on the ₹109 Cr Series B, and on the plan to go from 25 to 150 stores. With custom-made bottomwear, the stores and the app need to share one customer: saved measurements, quick reorders and store pickups.\n\nWe're Dinoustech, a Jaipur product team with 450+ projects delivered. We build D2C apps and store tools like these (saved fit profiles, one-tap reorder, endless aisle for stores) at a fixed price, live in 6-8 weeks.\n\nOpen to a quick 15-min call?" + SIGN,
  },
];
