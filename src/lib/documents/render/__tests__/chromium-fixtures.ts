export const TABLE_TPL = `<h2>{{companyName}}</h2>
<table><tbody>
<tr><th>Item</th><th>Amount</th></tr>
<tr data-repeat="pdcSchedule"><td>{{checkNumber}}</td><td>{{amount}}</td></tr>
</tbody></table>`;

export const HEADING_TPL = `<h1>{{companyName}}</h1><h2>Loan Agreement</h2>
<p>Borrower: {{borrowerName}}. Amount <b>{{amount}}</b>.<span data-if="isFinal"> FINAL.</span></p>`;

export const CTX = {
  companyName: "Loan Star Lending Group Corp.",
  borrowerName: "Jonathan Del Poso",
  amount: "90,000.00",
  isFinal: true,
  checkNumber: "102901",
  pdcSchedule: [
    { checkNumber: "102901", amount: "17,428.20" },
    { checkNumber: "102902", amount: "17,428.20" },
  ],
};
