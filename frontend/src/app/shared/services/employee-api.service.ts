import { Injectable } from "@angular/core";
import { Observable, of, throwError } from "rxjs";
import { Employee } from "../models/employee.model";

@Injectable({
  providedIn: "root",
})
export class EmployeeApiService {
  private readonly storageKey = "wage-tool-employees";
  private readonly nextIdStorageKey = "wage-tool-employees-next-id";

  constructor() {}

  getEmployees(): Observable<Employee[]> {
    return of(this.readEmployees());
  }

  createEmployee(employee: Employee): Observable<Employee> {
    const employees = this.readEmployees();
    const savedEmployee: Employee = {
      id: this.getNextId(),
      name: employee.name.trim(),
      rate: Number.isFinite(employee.rate) ? employee.rate : 0,
    };

    employees.push(savedEmployee);
    this.writeEmployees(employees);
    return of(savedEmployee);
  }

  updateEmployee(employee: Employee): Observable<Employee> {
    if (!employee.id) {
      return throwError(() => new Error("Employee id is required."));
    }

    const employees = this.readEmployees();
    const index = employees.findIndex((entry) => entry.id === employee.id);
    if (index === -1) {
      return throwError(() => new Error("Employee not found."));
    }

    const updatedEmployee: Employee = {
      id: employee.id,
      name: employee.name.trim(),
      rate: Number.isFinite(employee.rate) ? employee.rate : 0,
    };

    employees[index] = updatedEmployee;
    this.writeEmployees(employees);
    return of(updatedEmployee);
  }

  deleteEmployee(id: number): Observable<void> {
    const employees = this.readEmployees().filter(
      (employee) => employee.id !== id,
    );
    this.writeEmployees(employees);
    return of(void 0);
  }

  private readEmployees(): Employee[] {
    const raw = localStorage.getItem(this.storageKey);
    if (!raw) {
      return [];
    }

    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) {
        return [];
      }

      return parsed
        .filter((employee) => employee && typeof employee.name === "string")
        .map((employee) => ({
          id: employee.id,
          name: employee.name.trim(),
          rate: Number.isFinite(employee.rate) ? employee.rate : 0,
        }));
    } catch {
      return [];
    }
  }

  private writeEmployees(employees: Employee[]): void {
    localStorage.setItem(this.storageKey, JSON.stringify(employees));
  }

  private getNextId(): number {
    const raw = localStorage.getItem(this.nextIdStorageKey);
    const nextId = Number(raw);
    const normalized =
      Number.isInteger(nextId) && nextId > 0 ? nextId : this.getSeedId();
    localStorage.setItem(this.nextIdStorageKey, String(normalized + 1));
    return normalized;
  }

  private getSeedId(): number {
    return (
      this.readEmployees().reduce(
        (maxId, employee) => Math.max(maxId, employee.id ?? 0),
        0,
      ) + 1
    );
  }
}
