import { apiDownload, apiGet, apiSend } from "./http";
import { companyPath } from "./paths";
import type { BillingCheckoutResponse, BillingQuote, BillingStatusResponse, BillingVerifyInput, CompanyBilling, BillingOrder } from "./types";

function couponBody(couponCode?: string): { couponCode?: string } {
  const code = couponCode?.trim().toUpperCase() ?? "";
  return code ? { couponCode: code } : {};
}

export function getBillingStatus(companyId: string) {
  return apiGet<BillingStatusResponse>(companyPath(companyId, "/billing/status"));
}

export function quoteBilling(companyId: string, couponCode?: string) {
  return apiSend<BillingQuote>("POST", companyPath(companyId, "/billing/quote"), couponBody(couponCode));
}

export function checkoutBilling(companyId: string, couponCode?: string) {
  return apiSend<BillingCheckoutResponse>("POST", companyPath(companyId, "/billing/checkout"), couponBody(couponCode));
}

export function verifyBilling(companyId: string, input: BillingVerifyInput) {
  return apiSend<{ order: BillingOrder; billing: CompanyBilling }>("POST", companyPath(companyId, "/billing/verify"), {
    orderId: input.orderId,
    razorpayOrderId: input.razorpayOrderId,
    razorpayPaymentId: input.razorpayPaymentId,
    razorpaySignature: input.razorpaySignature,
  });
}

export function downloadBillingInvoice(companyId: string, orderId: string, invoiceNo: string) {
  return apiDownload(
    companyPath(companyId, `/billing/orders/${orderId}/invoice.pdf`),
    `mRetail-Invoice-${invoiceNo.replaceAll("/", "-")}.pdf`,
  );
}
