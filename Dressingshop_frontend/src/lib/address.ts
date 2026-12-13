import type { Address } from "@/types";

export type AddressForm = Omit<Address, "_id" | "isDefault">;
export type AddressErrors = Partial<Record<keyof AddressForm, string>>;

export const EMPTY_ADDRESS: AddressForm = { name: "", phone: "", address: "", city: "", state: "", pincode: "" };

export const ADDRESS_FIELDS: Array<{
  key: keyof AddressForm;
  label: string;
  placeholder: string;
  autoComplete: string;
  inputMode?: "numeric" | "tel";
  wide?: boolean;
  maxLength: number;
}> = [
  { key: "name", label: "Full name", placeholder: "Name of the receiver", autoComplete: "name", maxLength: 80 },
  { key: "phone", label: "Phone", placeholder: "10-digit mobile number", autoComplete: "tel", inputMode: "tel", maxLength: 20 },
  { key: "address", label: "Address", placeholder: "House no., street, area, landmark", autoComplete: "street-address", wide: true, maxLength: 300 },
  { key: "city", label: "City", placeholder: "City", autoComplete: "address-level2", maxLength: 80 },
  { key: "state", label: "State", placeholder: "State", autoComplete: "address-level1", maxLength: 80 },
  { key: "pincode", label: "Pincode", placeholder: "6-digit pincode", autoComplete: "postal-code", inputMode: "numeric", maxLength: 6 },
];

/** Mirrors the server's checks so mistakes show inline before submitting. */
export const validateAddress = (address: AddressForm): AddressErrors => {
  const errors: AddressErrors = {};
  ADDRESS_FIELDS.forEach(({ key, label }) => {
    if (!String(address[key] ?? "").trim()) errors[key] = `${label} is required`;
  });
  if (address.pincode && !/^\d{6}$/.test(address.pincode.trim())) errors.pincode = "Pincode must be 6 digits";
  if (address.phone && address.phone.replace(/\D/g, "").length < 10) errors.phone = "Enter a valid 10-digit number";
  return errors;
};

export const toAddressForm = (address: Address): AddressForm => ({
  name: address.name,
  phone: address.phone,
  address: address.address,
  city: address.city,
  state: address.state,
  pincode: address.pincode,
});
