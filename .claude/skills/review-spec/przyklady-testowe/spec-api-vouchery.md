# API voucherów prezentowych — specyfikacja

## Cel

REST API dla sklepu internetowego: klient kupuje voucher prezentowy i realizuje go przy zakupie.

## Endpointy

- `POST /vouchers` — zakup vouchera o wartości od 50 do 500 zł. Po opłaceniu przez operatora płatności tworzymy voucher z kodem (8 losowych znaków).
- `POST /vouchers/{kod}/redeem` — realizacja vouchera; body: `{ "orderId": ..., "amount": ..., "userId": ... }`. Kwota realizacji zmniejsza saldo vouchera.
- `GET /vouchers/{kod}` — saldo vouchera.
- `GET /users/{id}/vouchers` — wszystkie vouchery użytkownika.

## Reguły

- Saldo przechowujemy jako liczbę zmiennoprzecinkową (np. 49.99).
- Voucher można realizować częściowo, wiele razy, do wyczerpania salda.
- Rabat promocyjny 15% doliczany do vouchera kupionego w grudniu, zaokrąglony.
- Voucher ważny 12 miesięcy.
- Zwrot zamówienia opłaconego voucherem przywraca saldo.

## Płatności

- Operator płatności wysyła webhook `payment.completed`; po jego odebraniu tworzymy voucher i wysyłamy kod e-mailem.

## Wydajność

- API ma działać szybko.
