import { NewProductForm } from "./new-product-form"

export default function NewProductPage() {
  return <NewProductForm currencies={Intl.supportedValuesOf("currency")} />
}
