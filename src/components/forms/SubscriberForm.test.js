import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import SubscriberForm from "./SubscriberForm";
import { ValidationUtils } from "../../services/databaseService";
import { ToastProvider } from "../common/Toast";

const AREAS = [
  { id: 1, name: "V.O.C NAGAR" },
  { id: 2, name: "VILANTHANKAL ROAD" },
];

const STREETS = [
  { id: 1, name: "1 STREET" },
  { id: 2, name: "2 STREET" },
];

describe("ValidationUtils subscriber cleaning & validation", () => {
  test("preserves billing_type when cleaning subscriber data", () => {
    const cleaned = ValidationUtils.cleanSubscriberData({
      subscriber_name: "Test User",
      code: "1-12",
      box_no: 98765,
      area: "V.O.C NAGAR",
      street: "1 STREET",
      advance_amount: "100",
      subscription_amount: "250",
      opening_balance: "0",
      billing_type: "prepaid",
      last_bill_date: "2026-10-01",
    });

    expect(cleaned.billing_type).toBe("prepaid");
    expect(cleaned.box_no).toBe("98765");
    expect(cleaned.street_id).toBe(1);
    expect(cleaned.connection_id).toBe(12);
  });

  test("validates numeric box_no without crashing", () => {
    const result = ValidationUtils.validateSubscriber({
      subscriber_name: "Test User",
      code: "1-12",
      box_no: 98765,
      area: "V.O.C NAGAR",
      street: "1 STREET",
      advance_amount: 0,
      subscription_amount: 250,
      opening_balance: 0,
    });
    expect(result.isValid).toBe(true);
    expect(result.errors).toEqual([]);
  });
});

describe("SubscriberForm edit and update", () => {
  test("loads existing subscriber with custom area/street and ISO last_bill_date and submits updated data including billing_type", async () => {
    const onSubmit = jest.fn().mockResolvedValue({ success: true });
    const editingItem = {
      account_id: 42,
      subscriber_name: "Original Name",
      street_id: 1,
      connection_id: 12,
      code: "1-12",
      box_no: "BOX-100",
      area: "CUSTOM AREA",
      street: "14 STREET",
      advance_amount: 50,
      subscription_amount: 250,
      opening_balance: 100.333,
      last_bill_date: "2026-10-15T00:00:00.000Z",
      billing_type: "postpaid",
      connection_state: 1,
      account_state: 1,
    };

    const { container } = render(
      <ToastProvider>
        <SubscriberForm
          onSubmit={onSubmit}
          editingItem={editingItem}
          setEditingItem={jest.fn()}
          currentSubmenu="edit"
          areas={AREAS}
          streets={STREETS}
        />
      </ToastProvider>
    );

    const nameInput = container.querySelector('input[name="subscriber_name"]');
    const areaSelect = container.querySelector('select[name="area"]');
    const streetSelect = container.querySelector('select[name="street"]');
    const dateInput = container.querySelector('input[name="last_bill_date"]');

    expect(nameInput.value).toBe("Original Name");
    expect(areaSelect.value).toBe("CUSTOM AREA");
    expect(streetSelect.value).toBe("14 STREET");
    expect(dateInput.value).toBe("2026-10-15");

    fireEvent.change(nameInput, { target: { name: "subscriber_name", value: "Updated Name" } });
    fireEvent.click(screen.getByText("Prepaid"));
    fireEvent.click(screen.getByRole("button", { name: "Update" }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        account_id: 42,
        subscriber_name: "Updated Name",
        code: "1-12",
        area: "CUSTOM AREA",
        street: "14 STREET",
        billing_type: "prepaid",
        last_bill_date: "2026-10-15",
      })
    );
  });
});
