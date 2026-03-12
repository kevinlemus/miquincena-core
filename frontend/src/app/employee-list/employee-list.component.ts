import { Component, EventEmitter, OnInit, Output } from "@angular/core";
import { EmployeeApiService } from "../shared/services/employee-api.service";
import { Employee } from "../shared/models/employee.model";

@Component({
  selector: "app-employee-list",
  template: `
    <section class="panel employees-panel">
      <div class="header-row">
        <div>
          <p class="section-label">{{ "EMPLOYEES_LABEL" | translate }}</p>
          <h2>{{ "EMPLOYEES_TITLE" | translate }}</h2>
          <p class="helper">{{ "EMPLOYEES_HELP" | translate }}</p>
        </div>
        <button type="button" (click)="addDraft()">
          {{ "ADD_EMPLOYEE" | translate }}
        </button>
      </div>

      <div class="status success" *ngIf="successMessage">
        {{ successMessage }}
      </div>
      <div class="status error" *ngIf="errorMessage">{{ errorMessage }}</div>

      <div
        class="employee-card"
        *ngFor="let employee of employees; trackBy: trackByEmployee"
      >
        <label>
          <span>{{ "EMPLOYEE_NAME" | translate }}</span>
          <input [(ngModel)]="employee.name" />
        </label>

        <label>
          <span>{{ "RATE" | translate }}</span>
          <input
            type="number"
            min="0"
            step="0.01"
            [(ngModel)]="employee.rate"
          />
        </label>

        <div class="actions">
          <button type="button" (click)="saveEmployee(employee)">
            {{ "SAVE" | translate }}
          </button>
          <button
            type="button"
            class="danger"
            (click)="deleteEmployee(employee)"
          >
            {{ "DELETE" | translate }}
          </button>
        </div>
      </div>
    </section>
  `,
  styles: [
    `
      .panel {
        background: rgba(255, 248, 236, 0.92);
        border: 1px solid rgba(120, 53, 15, 0.12);
        border-radius: 24px;
        box-shadow: 0 24px 70px rgba(120, 53, 15, 0.08);
        padding: 20px;
      }

      .header-row {
        display: flex;
        justify-content: space-between;
        gap: 16px;
        align-items: flex-start;
        margin-bottom: 16px;
      }

      .section-label,
      .helper {
        margin: 0;
        color: #6b7280;
      }

      h2 {
        margin: 6px 0;
      }

      .employee-card {
        display: grid;
        gap: 12px;
        padding: 16px;
        border: 1px solid #fed7aa;
        background: rgba(255, 255, 255, 0.8);
        border-radius: 18px;
        margin-top: 12px;
      }

      label {
        display: grid;
        gap: 8px;
        color: #374151;
      }

      input {
        width: 100%;
        border: 1px solid #d1d5db;
        border-radius: 12px;
        padding: 10px 12px;
        font: inherit;
      }

      .actions {
        display: flex;
        gap: 10px;
      }

      button {
        border: 0;
        border-radius: 999px;
        padding: 10px 16px;
        font: inherit;
        cursor: pointer;
        background: #0f172a;
        color: #fff;
      }

      button.danger {
        background: #b91c1c;
      }

      .status {
        padding: 12px 14px;
        border-radius: 14px;
        margin-bottom: 10px;
      }

      .success {
        background: #ecfdf5;
        color: #166534;
      }

      .error {
        background: #fef2f2;
        color: #991b1b;
      }
    `,
  ],
})
export class EmployeeListComponent implements OnInit {
  @Output() employeesChange = new EventEmitter<Employee[]>();

  employees: Employee[] = [];
  successMessage = "";
  errorMessage = "";

  constructor(private employeeApi: EmployeeApiService) {}

  ngOnInit(): void {
    this.loadEmployees();
  }

  trackByEmployee(_: number, employee: Employee): number {
    return employee.id ?? 0;
  }

  addDraft(): void {
    this.employees = [...this.employees, { name: "", rate: 0 }];
    this.emitEmployees();
  }

  saveEmployee(employee: Employee): void {
    this.clearMessages();
    if (!employee.name.trim()) {
      this.errorMessage = "Employee name is required.";
      return;
    }

    const request = employee.id
      ? this.employeeApi.updateEmployee(employee)
      : this.employeeApi.createEmployee(employee);

    request.subscribe({
      next: () => {
        this.successMessage = "Employee saved.";
        this.loadEmployees();
      },
      error: () => {
        this.errorMessage =
          "Unable to save employee. Make sure the backend is running on port 8080.";
      },
    });
  }

  deleteEmployee(employee: Employee): void {
    this.clearMessages();

    if (!employee.id) {
      this.employees = this.employees.filter((item) => item !== employee);
      this.emitEmployees();
      return;
    }

    this.employeeApi.deleteEmployee(employee.id).subscribe({
      next: () => {
        this.successMessage = "Employee removed.";
        this.loadEmployees();
      },
      error: () => {
        this.errorMessage = "Unable to remove employee.";
      },
    });
  }

  private loadEmployees(): void {
    this.employeeApi.getEmployees().subscribe({
      next: (employees) => {
        this.employees = employees;
        this.emitEmployees();
      },
      error: () => {
        this.errorMessage =
          "Unable to load employees. Start the backend and refresh.";
      },
    });
  }

  private emitEmployees(): void {
    this.employeesChange.emit([...this.employees]);
  }

  private clearMessages(): void {
    this.successMessage = "";
    this.errorMessage = "";
  }
}
