"""Offline unit economics using explicitly supplied rates in one currency."""
from decimal import Decimal, ROUND_HALF_UP
from . import number, text


def estimate(home, data):
    def amount(value):
        return Decimal(str(number(value, 0, 10**12)))

    def money(value):
        return str(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))

    costs = {}
    for item in data["items"]:
        name = text(item["name"])
        if name in costs:
            raise ValueError("Repeated line item")
        costs[name] = amount(item["units"]) * amount(item["rate"])
    if not costs:
        raise ValueError("Specify at least one cost")
    total = sum(costs.values())
    price = amount(data["price"])
    return dict(currency=text(data["currency"]), costs={k: money(v) for k,v in costs.items()},
                total=money(total), contribution=money(price-total),
                withinBudget=total <= amount(data["budget"]))


ACTIONS = {"estimate": estimate}
