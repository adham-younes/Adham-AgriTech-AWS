import { useLanguageContext } from "@/lib/i18n/language-context"

const en = {
  login: "Sign in", signingIn: "Signing in…",
  loginIntro: "Use your email and password to open your farm dashboard.",
  email: "Email address", password: "Password", forgot: "Forgot your password?",
  noAccount: "New to Adham AgriTech?", join: "Create an account",
  signupIntro: "Enter your details to create your farm account.",
  fullName: "Full name", nameExample: "Alex Morgan", phone: "Phone including international calling code (optional)",
  role: "Account type", farmer: "Farmer", engineer: "Agricultural engineer", manager: "Manager",
  confirmPassword: "Confirm password", passwordHint: "Use at least 8 characters.",
  hasAccount: "Already have an account?", creating: "Creating your account…",
  mismatch: "The passwords do not match.",
  invalidLogin: "Check your email and password and try again.",
  unconfirmed: "Confirm the email address for this account before signing in.",
  loginFailed: "Could not sign in. Please try again.", signupFailed: "Could not create your account. Check your details and try again.",
  rateLimited: "Too many attempts. Please wait before trying again.",
  weakPassword: "Choose a stronger password and try again.",
  recovery: "Forgot your password?", recoveryIntro: "Enter the email address you use to sign in.",
  sendLink: "Send reset link", sending: "Sending…", backLogin: "Back to sign in",
  recoverySent: "If the address is registered, you’ll receive a password reset link by email.",
  recoveryFailed: "Could not request a reset link. Please try again.",
  reset: "Set a new password", resetIntro: "Enter and confirm a new password for your account.",
  newPassword: "New password", confirmNew: "Confirm new password", save: "Save new password", saving: "Saving…",
  resetFailed: "Could not update your password. Request a fresh link and try again.",
  resetComplete: "Your password has been updated.", requestLink: "Request a new reset link",
  invalidLink: "This link is missing, expired, or has already been used.",
  checkingLink: "Checking your reset link…",
  confirmTitle: "Check your email", confirmIntro: "Open the confirmation link to activate your account.",
  confirmTip: "If the email hasn’t arrived after a few minutes, check your spam folder.",
  authError: "We couldn’t finish this request", authErrorIntro: "Sign in again or request a new link.",
  signingOut: "Signing out…", signedOut: "You’re signed out", logoutFailure: "Could not sign out",
  logoutWait: "You’ll return to the home page shortly.", logoutRetry: "Please try signing out again.",
  home: "Home", dashboard: "Back to dashboard", retry: "Try again",
}
const ar: typeof en = {
  login: "تسجيل الدخول", signingIn: "جارٍ تسجيل الدخول…",
  loginIntro: "أدخل بريدك الإلكتروني وكلمة المرور للوصول إلى لوحة تحكم مزرعتك.",
  email: "البريد الإلكتروني", password: "كلمة المرور", forgot: "نسيت كلمة المرور؟",
  noAccount: "ليس لديك حساب؟", join: "إنشاء حساب جديد",
  signupIntro: "أدخل بياناتك لإنشاء حسابك على المنصة.",
  fullName: "الاسم الكامل", nameExample: "أحمد محمد", phone: "رقم الهاتف مع رمز الاتصال الدولي (اختياري)",
  role: "نوع الحساب", farmer: "مزارع", engineer: "مهندس زراعي", manager: "مدير",
  confirmPassword: "تأكيد كلمة المرور", passwordHint: "استخدم 8 أحرف على الأقل.",
  hasAccount: "لديك حساب بالفعل؟", creating: "جارٍ إنشاء الحساب…",
  mismatch: "كلمتا المرور غير متطابقتين.",
  invalidLogin: "تحقق من البريد الإلكتروني وكلمة المرور وحاول مرة أخرى.",
  unconfirmed: "أكّد بريدك الإلكتروني قبل تسجيل الدخول.",
  loginFailed: "تعذر تسجيل الدخول. حاول مرة أخرى.", signupFailed: "تعذر إنشاء الحساب. تحقق من بياناتك وحاول مرة أخرى.",
  rateLimited: "تجاوزت عدد المحاولات المسموح به. انتظر قليلًا ثم حاول مجددًا.",
  weakPassword: "اختر كلمة مرور أقوى وحاول مرة أخرى.",
  recovery: "استعادة كلمة المرور", recoveryIntro: "أدخل عنوان البريد الإلكتروني الذي تستخدمه لتسجيل الدخول.",
  sendLink: "إرسال رابط إعادة التعيين", sending: "جارٍ الإرسال…", backLogin: "العودة لتسجيل الدخول",
  recoverySent: "إذا كان البريد الإلكتروني مسجلًا، فستصلك رسالة تتضمن رابط إعادة تعيين كلمة المرور.",
  recoveryFailed: "تعذر طلب رابط إعادة التعيين. حاول مرة أخرى.",
  reset: "تعيين كلمة مرور جديدة", resetIntro: "أدخل كلمة مرور جديدة لحسابك وأكّدها.",
  newPassword: "كلمة المرور الجديدة", confirmNew: "تأكيد كلمة المرور الجديدة", save: "حفظ كلمة المرور الجديدة", saving: "جارٍ الحفظ…",
  resetFailed: "تعذر تحديث كلمة المرور. اطلب رابطًا جديدًا وحاول مرة أخرى.",
  resetComplete: "تم تحديث كلمة المرور.", requestLink: "طلب رابط جديد لإعادة التعيين",
  invalidLink: "الرابط غير صالح أو انتهت صلاحيته أو سبق استخدامه.", checkingLink: "جارٍ التحقق من رابط إعادة التعيين…",
  confirmTitle: "تحقّق من بريدك الإلكتروني", confirmIntro: "افتح رابط التأكيد المرسل إلى بريدك لتفعيل حسابك.",
  confirmTip: "إذا لم تصلك الرسالة بعد بضع دقائق، تحقق من مجلد الرسائل غير المرغوب فيها.",
  authError: "تعذر إتمام الطلب", authErrorIntro: "سجّل الدخول مجددًا أو اطلب رابطًا جديدًا.",
  signingOut: "جارٍ تسجيل الخروج…", signedOut: "تم تسجيل الخروج", logoutFailure: "تعذر تسجيل الخروج",
  logoutWait: "ستعود إلى الصفحة الرئيسية خلال لحظات.", logoutRetry: "يرجى محاولة تسجيل الخروج مرة أخرى.",
  home: "الرئيسية", dashboard: "العودة للوحة التحكم", retry: "المحاولة مجددًا",
}

export type AccountMessage = keyof typeof en

export function useAccountCopy() {
  return useLanguageContext().language === "ar" ? ar : en
}

export function accountError(error: unknown, fallback: AccountMessage): AccountMessage {
  if (typeof error !== "object" || !error) return fallback
  if ("status" in error && error.status === 429) return "rateLimited"
  if ("code" in error) {
    if (error.code === "invalid_credentials" || error.code === "INVALID_CREDENTIALS") return "invalidLogin"
    if (error.code === "email_not_confirmed") return "unconfirmed"
    if (error.code === "weak_password" || error.code === "WEAK_PASSWORD") return "weakPassword"
    if (error.code === "RATE_LIMITED") return "rateLimited"
  }
  return fallback
}
