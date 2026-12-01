import type { Database } from "@/types/database.types";
import { circularityTypes, deliveryOptions, physicalConditions } from "@/features/listings/schemas";
import { FieldError } from "@/features/auth/form-ui";
import type { AuthActionState } from "@/features/auth/action-state";
import type { ApproximateCoordinates } from "@/features/search/geolocation";
import { ListingLocationPicker } from "@/features/listings/listing-location-picker";

type CategoryOption = Pick<Database["public"]["Tables"]["categories"]["Row"], "id" | "name">;
type Listing = Database["public"]["Tables"]["listings"]["Row"];

const conditionLabels: Record<(typeof physicalConditions)[number], string> = {
  new: "Nuevo",
  like_new: "Como nuevo",
  good: "Buen estado",
  fair: "Estado aceptable",
  for_parts: "Para reparar o piezas",
};

const circularityLabels: Record<(typeof circularityTypes)[number], string> = {
  reused: "Reutilizado",
  restored: "Restaurado",
  refurbished: "Reacondicionado",
  recycled_material: "Hecho con materiales reciclados",
  reusable_material: "Material reutilizable",
};

const deliveryLabels: Record<(typeof deliveryOptions)[number], string> = {
  pickup: "Entrega en punto acordado",
  shipping: "Envío",
  local_delivery: "Entrega local",
};

function toPriceInput(minorUnits?: number) {
  if (minorUnits === undefined) return "";
  const whole = Math.floor(minorUnits / 100);
  const fraction = String(minorUnits % 100).padStart(2, "0");
  return `${whole}.${fraction}`;
}

export function ListingFormFields({
  categories,
  listing,
  initialLocation,
  state,
}: {
  categories: CategoryOption[];
  listing?: Listing;
  initialLocation?: ApproximateCoordinates | null;
  state: AuthActionState;
}) {
  return (
    <>
      <label className="form-field" htmlFor="categoryId">
        <span>Categoría</span>
        <select defaultValue={listing?.category_id ?? ""} id="categoryId" name="categoryId" required>
          <option disabled value="">Selecciona una categoría</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
        <FieldError name="categoryId" state={state} />
      </label>
      <label className="form-field" htmlFor="title">
        <span>Título</span>
        <input defaultValue={listing?.title ?? ""} id="title" maxLength={100} minLength={3} name="title" required />
        <FieldError name="title" state={state} />
      </label>
      <label className="form-field" htmlFor="description">
        <span>Descripción</span>
        <textarea defaultValue={listing?.description ?? ""} id="description" maxLength={5000} minLength={20} name="description" required rows={6} />
        <FieldError name="description" state={state} />
      </label>
      <label className="form-field" htmlFor="brand">
        <span>Marca <span className="field-hint">(opcional)</span></span>
        <input defaultValue={listing?.brand ?? ""} id="brand" maxLength={80} name="brand" />
        <FieldError name="brand" state={state} />
      </label>
      <div className="listing-form-grid">
        <label className="form-field" htmlFor="physicalCondition">
          <span>Estado físico</span>
          <select defaultValue={listing?.physical_condition ?? "good"} id="physicalCondition" name="physicalCondition" required>
            {physicalConditions.map((condition) => <option key={condition} value={condition}>{conditionLabels[condition]}</option>)}
          </select>
          <FieldError name="physicalCondition" state={state} />
        </label>
        <label className="form-field" htmlFor="circularityType">
          <span>Tipo de circularidad</span>
          <select defaultValue={listing?.circularity_type ?? "reused"} id="circularityType" name="circularityType" required>
            {circularityTypes.map((type) => <option key={type} value={type}>{circularityLabels[type]}</option>)}
          </select>
          <FieldError name="circularityType" state={state} />
        </label>
      </div>
      <div className="listing-form-grid">
        <label className="form-field" htmlFor="priceMxn">
          <span>Precio (MXN)</span>
          <input defaultValue={toPriceInput(listing?.price_mxn_minor)} id="priceMxn" inputMode="decimal" maxLength={16} name="priceMxn" pattern="([0-9]{1,3}(,[0-9]{3})+|[0-9]+)([.][0-9]{1,2})?" placeholder="0.00" required type="text" />
          <span className="field-hint">Usa punto decimal. Se guarda en centavos enteros; no se realizan cálculos con decimales binarios.</span>
          <FieldError name="priceMxn" state={state} />
        </label>
        <label className="form-field" htmlFor="weightGrams">
          <span>Peso en gramos <span className="field-hint">(opcional)</span></span>
          <input defaultValue={listing?.weight_grams ?? ""} id="weightGrams" inputMode="numeric" max="2500000" min="1" name="weightGrams" type="number" />
          <FieldError name="weightGrams" state={state} />
        </label>
      </div>
      <div className="listing-form-grid">
        <label className="form-field" htmlFor="municipality">
          <span>Municipio o zona aproximada</span>
          <input defaultValue={listing?.municipality ?? ""} id="municipality" maxLength={120} name="municipality" />
          <FieldError name="municipality" state={state} />
        </label>
        <label className="form-field" htmlFor="state">
          <span>Estado</span>
          <input defaultValue={listing?.state ?? ""} id="state" maxLength={120} name="state" />
          <FieldError name="state" state={state} />
        </label>
      </div>
      <ListingLocationPicker initialLocation={initialLocation} />
      <fieldset className="listing-option-group">
        <legend>Opciones de entrega</legend>
        {deliveryOptions.map((option) => (
          <label className="consent-field" key={option}>
            <input
              defaultChecked={listing ? listing.delivery_options.includes(option) : option === "pickup"}
              name="deliveryOptions"
              type="checkbox"
              value={option}
            />
            <span>{deliveryLabels[option]}</span>
          </label>
        ))}
        <FieldError name="deliveryOptions" state={state} />
      </fieldset>
      <label className="consent-field">
        <input defaultChecked={listing?.is_price_negotiable ?? false} name="isPriceNegotiable" type="checkbox" />
        <span>El precio es negociable</span>
      </label>
      <fieldset className="listing-option-group">
        <legend>Ventas al mayoreo</legend>
        <label className="consent-field">
          <input defaultChecked={listing?.wholesale_min_quantity !== null && listing?.wholesale_min_quantity !== undefined} name="isWholesale" type="checkbox" />
          <span>Ofrecer precio preferencial por volumen</span>
        </label>
        <div className="listing-form-grid">
          <label className="form-field" htmlFor="wholesaleMinQuantity">
            <span>Cantidad mínima</span>
            <input defaultValue={listing?.wholesale_min_quantity ?? ""} id="wholesaleMinQuantity" inputMode="numeric" max="1000000" min="2" name="wholesaleMinQuantity" type="number" />
            <FieldError name="wholesaleMinQuantity" state={state} />
          </label>
          <label className="form-field" htmlFor="wholesalePriceMxn">
            <span>Precio por unidad desde esa cantidad (MXN)</span>
            <input defaultValue={toPriceInput(listing?.wholesale_price_mxn_minor ?? undefined)} id="wholesalePriceMxn" inputMode="decimal" name="wholesalePriceMxn" placeholder="0.00" type="text" />
            <FieldError name="wholesalePriceMxn" state={state} />
          </label>
        </div>
        <p className="field-hint">Los compradores pueden solicitar una cotización por mensaje. El precio final se acuerda entre ambas partes.</p>
      </fieldset>
    </>
  );
}
