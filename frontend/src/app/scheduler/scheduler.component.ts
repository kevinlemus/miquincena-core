import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Subscription } from 'rxjs';
import { TranslateService } from '@ngx-translate/core';
import { Employee } from '../shared/models/employee.model';
import { EmployeeApiService } from '../shared/services/employee-api.service';

type PeriodType = 'weekly' | 'biweekly';

@Component({
  selector: 'app-scheduler',
  template: `
    <section class="workspace">
      <div class="meta-card print-header">
        <div class="print-brand">
          <div class="logo-frame" [class.has-image]="logoDataUrl">
            <img *ngIf="logoDataUrl" [src]="logoDataUrl" [alt]="companyName" />
            <span *ngIf="!logoDataUrl">{{ 'LOGO_PLACEHOLDER' | translate }}</span>
          </div>

          <div class="brand-copy">
            <p class="company-kicker">quincena.app</p>
            <h2 class="print-only-inline">{{ companyName }}</h2>
            <label class="field brand-field no-print">
              <span>{{ 'COMPANY_NAME' | translate }}</span>
              <input [(ngModel)]="companyName" (ngModelChange)="persistSchedule()" />
            </label>
            <p>{{ 'PRINT_SUBTITLE' | translate }}</p>
            <p class="logo-note no-print">{{ 'LOGO_NOTE' | translate }}</p>
          </div>
        </div>

        <div class="meta-actions no-print">
          <label class="upload-button">
            <input type="file" accept="image/*" (change)="onLogoSelected($event)" />
            {{ 'UPLOAD_LOGO' | translate }}
          </label>
          <button type="button" class="ghost" *ngIf="logoDataUrl" (click)="clearLogo()">{{ 'REMOVE_LOGO' | translate }}</button>
        </div>
      </div>

      <div class="toolbar panel no-print">
        <div class="toolbar-intro">
          <p class="toolbar-kicker">{{ 'TABLE_CONTROLS' | translate }}</p>
          <p class="toolbar-note">{{ 'TABLE_CONTROLS_NOTE' | translate }}</p>
        </div>

        <div class="toolbar-left">
          <div class="field calendar-field">
            <span>{{ 'START_DATE' | translate }}</span>
            <div class="calendar-shell" (click)="$event.stopPropagation()">
              <div class="calendar-control-row">
                <button type="button" class="period-nav" (click)="navigatePeriod(-1)" aria-label="Previous period">
                  &#8249;
                </button>
                <button type="button" class="calendar-trigger" (click)="toggleCalendar()">
                  <span class="calendar-trigger-range">{{ currentPeriodRangeLabel }}</span>
                </button>
                <button type="button" class="period-nav" (click)="navigatePeriod(1)" aria-label="Next period">
                  &#8250;
                </button>
              </div>

              <div class="calendar-popover" *ngIf="isCalendarOpen">
                <div class="calendar-header">
                  <button type="button" class="calendar-nav" (click)="shiftCalendarMonth(-1)">&#8249;</button>
                  <div class="calendar-title">{{ calendarMonthLabel }}</div>
                  <button type="button" class="calendar-nav" (click)="shiftCalendarMonth(1)">&#8250;</button>
                </div>

                <div class="calendar-weekdays">
                  <span *ngFor="let weekday of calendarWeekdayLabels">{{ weekday }}</span>
                </div>

                <div class="calendar-grid">
                  <button
                    *ngFor="let day of calendarDays"
                    type="button"
                    class="calendar-day"
                    [class.other-month]="!day.isCurrentMonth"
                    [class.selected]="day.isSelected"
                    [class.today]="day.isToday"
                    [class.in-period]="day.isInActivePeriod"
                    (click)="selectCalendarDate(day.dateValue); $event.stopPropagation()"
                  >
                    {{ day.dayNumber }}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <label class="field search-field">
            <span>{{ 'SEARCH' | translate }}</span>
            <input [(ngModel)]="searchTerm" [placeholder]="'SEARCH_PLACEHOLDER' | translate" />
          </label>
        </div>

        <div class="toolbar-right">
          <div class="period-toggle">
            <button type="button" [class.active]="period === 'weekly'" (click)="setPeriod('weekly')">
              {{ 'WEEKLY' | translate }}
            </button>
            <button type="button" [class.active]="period === 'biweekly'" (click)="setPeriod('biweekly')">
              {{ 'BIWEEKLY' | translate }}
            </button>
          </div>

          <button type="button" class="ghost" (click)="savePdf()">{{ 'SAVE_PDF' | translate }}</button>
          <button type="button" class="primary" (click)="printPage()">{{ 'PRINT' | translate }}</button>
        </div>
      </div>

      <div class="status success no-print" *ngIf="successMessage">{{ successMessage }}</div>
      <div class="status error no-print" *ngIf="errorMessage">{{ errorMessage }}</div>

      <div class="empty-state" *ngIf="!employees.length && !draftEmployee.name">
        <h2>{{ 'SCHEDULE_EMPTY_TITLE' | translate }}</h2>
        <p>{{ 'SCHEDULE_EMPTY_BODY' | translate }}</p>
      </div>

      <div class="table-shell panel">
        <table>
          <thead>
            <tr>
              <th class="sticky-col sticky-name">{{ 'EMPLOYEE_NAME' | translate }}</th>
              <th>{{ 'RATE' | translate }}</th>
              <th *ngFor="let day of dayColumns">{{ day.shortLabel }}</th>
              <th>{{ 'TOTAL_HOURS' | translate }}</th>
              <th>{{ 'ESTIMATED_PAY' | translate }}</th>
              <th class="no-print">{{ 'ACTIONS' | translate }}</th>
            </tr>
            <tr class="date-row">
              <th class="sticky-col sticky-name">{{ companyName }}</th>
              <th></th>
              <th *ngFor="let day of dayColumns">{{ day.dateLabel }}</th>
              <th>{{ totalHoursAllEmployees | number: '1.0-2' }}</th>
              <th>{{ totalPayAllEmployees | currency: 'USD' : 'symbol' : '1.2-2' }}</th>
              <th class="no-print"></th>
            </tr>
          </thead>

          <tbody>
            <tr *ngIf="!displayedEmployees.length && employees.length" class="search-empty no-print">
              <td [attr.colspan]="dayColumns.length + 5">{{ 'SEARCH_EMPTY' | translate }}</td>
            </tr>

            <tr *ngFor="let employee of displayedEmployees; trackBy: trackByEmployee">
              <td class="sticky-col sticky-name name-cell">
                <input class="no-print" [(ngModel)]="employee.name" (ngModelChange)="clearMessages()" (blur)="saveEmployee(employee, true)" />
                <span class="print-only print-value align-left">{{ employee.name || ' ' }}</span>
              </td>
              <td>
                <input class="no-print" type="number" min="0" step="0.01" inputmode="decimal" [(ngModel)]="employee.rate" (ngModelChange)="clearMessages()" (focus)="selectNumericInput($event)" (keydown)="onNumericKeyDown($event)" (blur)="saveEmployee(employee, true)" />
                <span class="print-only print-value">{{ employee.rate | currency: 'USD' : 'symbol' : '1.2-2' }}</span>
              </td>
              <td *ngFor="let day of dayColumns; let dayIndex = index">
                <input
                  class="no-print"
                  type="number"
                  min="0"
                  step="0.25"
                  inputmode="decimal"
                  [ngModel]="getHours(employee.id, dayIndex)"
                  (ngModelChange)="setHours(employee.id, dayIndex, $event)"
                  (focus)="selectNumericInput($event)"
                  (keydown)="onNumericKeyDown($event)"
                />
                <span class="print-only print-value">{{ getHours(employee.id, dayIndex) || 0 | number: '1.0-2' }}</span>
              </td>
              <td>{{ getRowTotal(employee.id) | number: '1.0-2' }}</td>
              <td>{{ getRowPay(employee) | currency: 'USD' : 'symbol' : '1.2-2' }}</td>
              <td class="action-cell no-print">
                <div class="action-stack">
                  <button type="button" class="mini danger" (click)="deleteEmployee(employee)">{{ 'DELETE' | translate }}</button>
                </div>
              </td>
            </tr>

            <tr class="draft-row no-print">
              <td class="sticky-col sticky-name name-cell">
                <input [(ngModel)]="draftEmployee.name" [placeholder]="'NEW_EMPLOYEE_PLACEHOLDER' | translate" />
              </td>
              <td>
                <input type="number" min="0" step="0.01" inputmode="decimal" [(ngModel)]="draftEmployee.rate" (focus)="selectNumericInput($event)" (keydown)="onNumericKeyDown($event)" />
              </td>
              <td *ngFor="let day of dayColumns; let dayIndex = index">
                <input type="number" min="0" step="0.25" inputmode="decimal" [ngModel]="draftHours[dayIndex]" (ngModelChange)="draftHours[dayIndex] = asNumber($event)" (focus)="selectNumericInput($event)" (keydown)="onNumericKeyDown($event)" />
              </td>
              <td>{{ draftHoursTotal | number: '1.0-2' }}</td>
              <td>{{ draftHoursTotal * draftEmployee.rate | currency: 'USD' : 'symbol' : '1.2-2' }}</td>
              <td class="action-cell">
                <div class="action-stack">
                  <button type="button" class="mini primary" (click)="createEmployee()">{{ 'ADD_EMPLOYEE' | translate }}</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  `,
  styles: [
    `
      .workspace {
        display: grid;
        gap: 18px;
      }

      .panel,
      .meta-card {
        background: rgba(255, 255, 255, 0.78);
        backdrop-filter: blur(18px);
        border: 1px solid rgba(255, 255, 255, 0.62);
        border-radius: 28px;
        box-shadow: 0 28px 80px rgba(105, 122, 155, 0.14);
      }

      .meta-card {
        display: flex;
        justify-content: space-between;
        gap: 20px;
        flex-wrap: wrap;
        padding: 20px;
      }

      .print-brand {
        display: flex;
        gap: 18px;
        align-items: center;
      }

      .brand-copy {
        display: grid;
        gap: 8px;
      }

      .logo-frame {
        width: 110px;
        height: 110px;
        border-radius: 28px;
        border: 2px dashed #bfdde0;
        background: linear-gradient(180deg, rgba(255, 233, 242, 0.9), rgba(236, 248, 244, 0.9));
        display: grid;
        place-items: center;
        overflow: hidden;
        color: #6f8191;
        text-align: center;
        padding: 10px;
        font-size: 0.78rem;
        font-weight: 600;
      }

      .logo-frame.has-image {
        border-style: solid;
        background: #fff;
      }

      .logo-frame img {
        width: 100%;
        height: 100%;
        object-fit: contain;
      }

      .company-kicker {
        margin: 0 0 8px;
        color: #7b89a8;
        text-transform: uppercase;
        letter-spacing: 0.14em;
        font-size: 0.78rem;
      }

      .meta-card h2 {
        margin: 0;
        font-size: 2rem;
        color: #56708f;
      }

      .print-only-inline {
        display: none;
      }

      .meta-card p {
        margin: 8px 0 0;
        color: #698199;
      }

      .logo-note {
        font-size: 0.95rem;
        color: #617387;
      }

      .brand-field {
        min-width: min(420px, 100%);
      }

      .meta-actions {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .upload-button {
        cursor: pointer;
      }

      .upload-button input {
        display: none;
      }

      .toolbar {
        padding: 18px 20px;
        display: flex;
        justify-content: space-between;
        gap: 18px;
        flex-wrap: wrap;
        position: relative;
        z-index: 30;
        overflow: visible;
      }

      .toolbar-intro {
        display: grid;
        gap: 4px;
        align-content: center;
        min-width: 210px;
      }

      .toolbar-kicker,
      .toolbar-note {
        margin: 0;
      }

      .toolbar-kicker {
        text-transform: uppercase;
        letter-spacing: 0.1em;
        font-size: 0.78rem;
        color: #7b89a8;
        font-weight: 700;
      }

      .toolbar-note {
        color: #617387;
        font-size: 0.95rem;
      }

      .toolbar-left,
      .toolbar-right {
        display: flex;
        gap: 12px;
        flex-wrap: wrap;
        align-items: flex-end;
      }

      .toolbar-right {
        align-items: center;
      }

      .field {
        display: grid;
        gap: 8px;
        color: #657184;
        font-size: 0.9rem;
      }

      .search-field {
        min-width: 300px;
      }

      .calendar-field {
        position: relative;
      }

      .calendar-shell {
        position: relative;
        min-width: 250px;
        z-index: 40;
      }

      .calendar-control-row {
        display: grid;
        grid-template-columns: 44px minmax(0, 1fr) 44px;
        gap: 10px;
        align-items: center;
      }

      .period-nav {
        width: 44px;
        height: 44px;
        padding: 0;
        border-radius: 16px;
        border: 1px solid rgba(197, 213, 229, 0.9);
        background: rgba(255, 255, 255, 0.88);
        color: #52657f;
        box-shadow: none;
        font-size: 1.1rem;
      }

      .calendar-trigger {
        width: 100%;
        border-radius: 20px;
        border: 1px solid #d9dfeb;
        padding: 12px 14px;
        background: rgba(255, 255, 255, 0.9);
        color: #425269;
        display: flex;
        align-items: center;
        text-align: left;
        box-shadow: none;
      }

      .calendar-trigger:hover,
      .calendar-nav:hover,
      .calendar-day:hover {
        transform: none;
        box-shadow: 0 10px 24px rgba(143, 174, 207, 0.18);
      }

      .calendar-trigger-range {
        font-size: 0.96rem;
        font-weight: 700;
        color: #52657f;
      }

      .calendar-popover {
        position: absolute;
        top: calc(100% + 10px);
        left: 0;
        z-index: 60;
        width: min(320px, 90vw);
        padding: 14px;
        border-radius: 24px;
        border: 1px solid rgba(197, 213, 229, 0.9);
        background: linear-gradient(180deg, rgba(255, 252, 254, 0.98), rgba(242, 248, 255, 0.98));
        box-shadow: 0 24px 60px rgba(105, 122, 155, 0.2);
      }

      .calendar-header {
        display: grid;
        grid-template-columns: 40px 1fr 40px;
        align-items: center;
        gap: 10px;
        margin-bottom: 12px;
      }

      .calendar-title {
        text-align: center;
        color: #52657f;
        font-weight: 700;
      }

      .calendar-nav {
        width: 40px;
        height: 40px;
        padding: 0;
        border-radius: 14px;
        border: 1px solid rgba(197, 213, 229, 0.9);
        background: rgba(255, 255, 255, 0.88);
        color: #52657f;
        box-shadow: none;
      }

      .calendar-weekdays,
      .calendar-grid {
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        gap: 8px;
      }

      .calendar-weekdays {
        margin-bottom: 8px;
        color: #7b89a8;
        font-size: 0.75rem;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        text-align: center;
      }

      .calendar-day {
        min-height: 40px;
        border-radius: 14px;
        border: 1px solid rgba(219, 228, 240, 0.95);
        background: rgba(255, 255, 255, 0.88);
        color: #52657f;
        padding: 0;
        box-shadow: none;
      }

      .calendar-day.other-month {
        color: #a1adc2;
        background: rgba(247, 250, 254, 0.8);
      }

      .calendar-day.in-period {
        border-color: rgba(143, 199, 247, 0.72);
        background: linear-gradient(180deg, rgba(239, 247, 255, 0.96), rgba(252, 241, 247, 0.96));
      }

      .calendar-day.today {
        border-color: rgba(168, 222, 194, 0.95);
      }

      .calendar-day.selected {
        background: linear-gradient(135deg, #f7b4ce, #8fc7f7 62%, #a8dec2);
        border-color: transparent;
        color: #fff;
      }

      .table-shell {
        padding: 14px;
        overflow: hidden;
      }

      input {
        width: 100%;
        border: 1px solid #d9dfeb;
        border-radius: 16px;
        padding: 11px 12px;
        font: inherit;
        color: #425269;
        background: rgba(255, 255, 255, 0.85);
      }

      .period-toggle {
        display: inline-flex;
        padding: 4px;
        border-radius: 999px;
        background: linear-gradient(180deg, #fce7f3, #dbeafe);
      }

      button {
        border: 1px solid transparent;
        border-radius: 999px;
        padding: 10px 16px;
        font: inherit;
        cursor: pointer;
        background: #6987af;
        color: #fff;
        transition: transform 120ms ease, box-shadow 120ms ease;
      }

      button:hover {
        transform: translateY(-1px);
        box-shadow: 0 12px 24px rgba(105, 135, 175, 0.18);
      }

      .period-toggle button {
        background: transparent;
        color: #536178;
        box-shadow: none;
      }

      .period-toggle button.active {
        background: linear-gradient(135deg, #f9b8d1, #8fc7f7);
        color: #fff;
      }

      button.primary,
      .upload-button {
        background: linear-gradient(135deg, #f7b4ce, #8fc7f7 62%, #a8dec2);
        color: #fff;
        border: 0;
      }

      button.ghost,
      .upload-button {
        color: #52657f;
        background: rgba(255, 255, 255, 0.74);
        border: 1px solid rgba(166, 187, 208, 0.7);
        padding: 10px 16px;
        border-radius: 999px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }

      .upload-button {
        font: inherit;
      }

      .mini {
        padding: 8px 12px;
        font-size: 0.88rem;
      }

      .mini.primary,
      .mini.accent {
        background: linear-gradient(135deg, #f7b4ce, #8fc7f7 62%, #a8dec2);
      }

      .mini.danger {
        background: #f39ca2;
      }

      .empty-state {
        padding: 32px;
        border-radius: 28px;
        background: linear-gradient(135deg, rgba(255, 231, 240, 0.92), rgba(232, 244, 255, 0.92), rgba(230, 250, 239, 0.92));
        color: #55657c;
      }

      table {
        width: 100%;
        min-width: 1380px;
        border-collapse: separate;
        border-spacing: 0;
      }

      .table-shell {
        overflow: auto;
        position: relative;
        z-index: 1;
      }

      th,
      td {
        border-bottom: 1px solid rgba(203, 213, 225, 0.72);
        padding: 12px 10px;
        text-align: center;
        white-space: nowrap;
        background: rgba(255, 255, 255, 0.55);
      }

      thead th {
        position: sticky;
        top: 0;
        z-index: 1;
        background: rgba(255, 250, 252, 0.96);
        color: #60718c;
      }

      .date-row th {
        font-weight: 500;
        color: #7b8a9f;
      }

      .sticky-col {
        position: sticky;
        left: 0;
        z-index: 2;
        text-align: left;
        background: rgba(255, 252, 253, 0.98);
      }

      .sticky-name {
        min-width: 220px;
      }

      .name-cell {
        font-weight: 600;
      }

      .print-only {
        display: none;
      }

      .print-value {
        font-size: 0.96rem;
        color: #425269;
      }

      .align-left {
        text-align: left;
      }

      td input {
        min-width: 84px;
        text-align: center;
        padding: 8px 10px;
      }

      .action-cell {
        vertical-align: middle;
      }

      .action-stack {
        display: flex;
        gap: 8px;
        justify-content: center;
        align-items: center;
      }

      .draft-row td {
        background: rgba(243, 248, 255, 0.72);
      }

      .search-empty td {
        text-align: center;
        padding: 18px;
        color: #617387;
        font-weight: 600;
      }

      .status {
        padding: 12px 16px;
        border-radius: 18px;
        font-weight: 500;
      }

      .success {
        background: rgba(226, 251, 239, 0.92);
        color: #2e6f66;
      }

      .error {
        background: rgba(255, 233, 236, 0.96);
        color: #b55c67;
      }

      @media (max-width: 900px) {
        .meta-card,
        .toolbar {
          display: grid;
        }

        .print-brand {
          align-items: flex-start;
        }

        .toolbar-intro {
          min-width: 0;
        }

        .calendar-shell,
        .search-field {
          min-width: 0;
        }
      }

      @media print {
        .workspace {
          gap: 0;
        }

        .panel,
        .meta-card,
        th,
        td,
        .sticky-col {
          box-shadow: none;
          background: #fff;
        }

        .table-shell {
          overflow: visible;
          padding: 0;
          border: 0;
        }

        table {
          min-width: 0;
        }

        .sticky-col,
        thead th {
          position: static;
        }

        .print-only {
          display: block;
        }

        .print-only-inline {
          display: block;
        }

        .print-value {
          min-height: 1.2rem;
        }

        th,
        td {
          font-size: 11pt;
          padding: 10px 8px;
        }

        .meta-card {
          margin-bottom: 14px;
        }

        .meta-card h2 {
          font-size: 18pt;
        }
      }
    `
  ]
})
export class SchedulerComponent implements OnInit, OnDestroy {
  employees: Employee[] = [];

  companyName = 'MiQuincena LLC';
  startDate = this.toDateInputValue(new Date());
  period: PeriodType = 'weekly';
  dayColumns: Array<{ shortLabel: string; dateLabel: string }> = [];
  draftEmployee: Employee = { name: '', rate: 0 };
  draftHours: number[] = [];
  logoDataUrl = '';
  searchTerm = '';
  successMessage = '';
  errorMessage = '';
  isCalendarOpen = false;
  calendarMonth = this.getMonthStart(new Date());

  private successMessageKey = '';
  private errorMessageKey = '';
  private langChangeSubscription?: Subscription;
  private schedule: Record<string, number[]> = {};
  private scheduleHistory: Record<string, Record<string, number[]>> = {};
  private currentPeriodKey = '';
  private employeesLoaded = false;

  constructor(
    private readonly employeeApi: EmployeeApiService,
    private readonly translate: TranslateService
  ) {
    this.restoreState();
    this.refreshColumns(false);
  }

  ngOnInit(): void {
    this.langChangeSubscription = this.translate.onLangChange.subscribe(() => {
      this.refreshMessages();
    });
    this.loadEmployees();
  }

  ngOnDestroy(): void {
    this.langChangeSubscription?.unsubscribe();
  }

  get displayedEmployees(): Employee[] {
    const query = this.searchTerm.trim().toLowerCase();
    if (!query) {
      return this.employees;
    }
    return this.employees.filter((employee) => employee.name.toLowerCase().includes(query));
  }

  get totalHoursAllEmployees(): number {
    return this.displayedEmployees.reduce((sum, employee) => sum + this.getRowTotal(employee.id), 0);
  }

  get draftHoursTotal(): number {
    return this.draftHours.reduce((sum, hours) => sum + (hours || 0), 0);
  }

  get totalPayAllEmployees(): number {
    return this.displayedEmployees.reduce((sum, employee) => sum + this.getRowPay(employee), 0);
  }

  get formattedStartDate(): string {
    return new Intl.DateTimeFormat(this.calendarLocale, {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }).format(this.parseDateInput(this.startDate));
  }

  get currentPeriodRangeLabel(): string {
    const start = this.getPeriodStartDate();
    const end = new Date(start);
    end.setDate(start.getDate() + this.getPeriodLength() - 1);
    const formatter = new Intl.DateTimeFormat(this.calendarLocale, {
      month: 'short',
      day: 'numeric'
    });
    return `${formatter.format(start)} - ${formatter.format(end)}`;
  }

  get calendarMonthLabel(): string {
    return new Intl.DateTimeFormat(this.calendarLocale, {
      month: 'long',
      year: 'numeric'
    }).format(this.calendarMonth);
  }

  get calendarWeekdayLabels(): string[] {
    const start = this.getStartOfWeek(this.calendarMonth);
    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date(start);
      day.setDate(start.getDate() + index);
      return new Intl.DateTimeFormat(this.calendarLocale, { weekday: 'short' }).format(day);
    });
  }

  get calendarDays(): Array<{
    dateValue: string;
    dayNumber: number;
    isCurrentMonth: boolean;
    isSelected: boolean;
    isToday: boolean;
    isInActivePeriod: boolean;
  }> {
    const gridStart = this.getStartOfWeek(this.calendarMonth);
    const visibleMonth = this.calendarMonth.getMonth();
    const todayValue = this.toDateInputValue(new Date());
    const selectedValue = this.startDate;
    const periodStart = this.getPeriodStartDate();
    const periodEnd = new Date(periodStart);
    periodEnd.setDate(periodStart.getDate() + this.getPeriodLength() - 1);

    return Array.from({ length: 42 }, (_, index) => {
      const current = new Date(gridStart);
      current.setDate(gridStart.getDate() + index);
      const dateValue = this.toDateInputValue(current);
      return {
        dateValue,
        dayNumber: current.getDate(),
        isCurrentMonth: current.getMonth() === visibleMonth,
        isSelected: dateValue === selectedValue,
        isToday: dateValue === todayValue,
        isInActivePeriod: current >= periodStart && current <= periodEnd
      };
    });
  }

  setPeriod(period: PeriodType): void {
    if (this.period === period) {
      return;
    }

    this.commitCurrentSchedule();
    this.period = period;
    this.refreshColumns(false);
  }

  refreshColumns(persistCurrent = true): void {
    if (persistCurrent) {
      this.commitCurrentSchedule();
    }

    const totalDays = this.getPeriodLength();
    const formatter = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
    const labelFormatter = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
    const start = this.getPeriodStartDate();

    this.dayColumns = Array.from({ length: totalDays }, (_, index) => {
      const current = new Date(start);
      current.setDate(start.getDate() + index);
      return {
        shortLabel: labelFormatter.format(current),
        dateLabel: formatter.format(current)
      };
    });

    this.currentPeriodKey = this.buildPeriodKey(this.period, this.startDate);
    this.schedule = this.loadScheduleForPeriod(this.period, this.startDate);
    this.ensureScheduleShape();
    this.draftHours = Array.from({ length: totalDays }, (_, index) => this.draftHours[index] ?? 0);
    this.calendarMonth = this.getMonthStart(this.parseDateInput(this.startDate));
    this.persistSchedule();
  }

  toggleCalendar(): void {
    this.isCalendarOpen = !this.isCalendarOpen;
    if (this.isCalendarOpen) {
      this.calendarMonth = this.getMonthStart(this.parseDateInput(this.startDate));
    }
  }

  shiftCalendarMonth(offset: number): void {
    const next = new Date(this.calendarMonth);
    next.setMonth(next.getMonth() + offset);
    this.calendarMonth = this.getMonthStart(next);
  }

  selectCalendarDate(dateValue: string): void {
    this.commitCurrentSchedule();
    this.startDate = dateValue;
    this.isCalendarOpen = false;
    this.refreshColumns(false);
  }

  navigatePeriod(offset: number): void {
    if (!offset) {
      return;
    }

    this.commitCurrentSchedule();
    const nextDate = this.parseDateInput(this.startDate);
    nextDate.setDate(nextDate.getDate() + this.getPeriodLength() * offset);
    this.startDate = this.toDateInputValue(nextDate);
    this.isCalendarOpen = false;
    this.refreshColumns(false);
  }

  @HostListener('document:click')
  handleDocumentClick(): void {
    this.isCalendarOpen = false;
  }

  @HostListener('document:keydown.escape')
  handleEscapeKey(): void {
    this.isCalendarOpen = false;
  }

  trackByEmployee(_: number, employee: Employee): number {
    return employee.id ?? 0;
  }

  getHours(employeeId: number | undefined, dayIndex: number): number | null {
    if (!employeeId) {
      return null;
    }
    return this.schedule[String(employeeId)]?.[dayIndex] ?? null;
  }

  setHours(employeeId: number | undefined, dayIndex: number, value: string | number): void {
    if (!employeeId) {
      return;
    }
    const normalized = Number(value);
    if (!this.schedule[String(employeeId)]) {
      this.schedule[String(employeeId)] = this.createEmptyRow();
    }
    this.schedule[String(employeeId)][dayIndex] = Number.isFinite(normalized) ? normalized : 0;
    this.persistSchedule();
  }

  asNumber(value: string | number): number {
    const normalized = Number(value);
    return Number.isFinite(normalized) ? normalized : 0;
  }

  selectNumericInput(event: FocusEvent): void {
    const target = event.target as HTMLInputElement | null;
    window.setTimeout(() => target?.select(), 0);
  }

  onNumericKeyDown(event: KeyboardEvent): void {
    const allowedKeys = ['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (allowedKeys.includes(event.key) || event.ctrlKey || event.metaKey) {
      return;
    }

    if (['e', 'E', '+', '-'].includes(event.key)) {
      event.preventDefault();
      return;
    }

    if (event.key === '.') {
      const target = event.target as HTMLInputElement | null;
      if (target?.value.includes('.')) {
        event.preventDefault();
      }
      return;
    }

    if (!/^[0-9]$/.test(event.key)) {
      event.preventDefault();
    }
  }

  getRowTotal(employeeId: number | undefined): number {
    if (!employeeId) {
      return 0;
    }
    return (this.schedule[String(employeeId)] ?? []).reduce((sum, hours) => sum + (hours || 0), 0);
  }

  getRowPay(employee: Employee): number {
    return this.getRowTotal(employee.id) * employee.rate;
  }

  printPage(): void {
    const pdfExport = this.createPdfExport(true);
    const blob = pdfExport.doc.output('blob');
    const blobUrl = URL.createObjectURL(blob);
    const printFrame = document.createElement('iframe');
    printFrame.style.position = 'fixed';
    printFrame.style.width = '0';
    printFrame.style.height = '0';
    printFrame.style.border = '0';
    printFrame.style.opacity = '0';
    printFrame.style.pointerEvents = 'none';

    printFrame.onload = () => {
      window.setTimeout(() => {
        try {
          printFrame.contentWindow?.focus();
          printFrame.contentWindow?.print();
        } catch {
          this.setErrorMessage('ERROR_PRINT_WINDOW_BLOCKED');
        }
      }, 350);

      window.setTimeout(() => {
        printFrame.remove();
        URL.revokeObjectURL(blobUrl);
      }, 60000);
    };

    printFrame.src = blobUrl;
    document.body.appendChild(printFrame);
  }

  savePdf(): void {
    const pdfExport = this.createPdfExport();
    pdfExport.doc.save(pdfExport.filename);
  }

  clearMessages(): void {
    this.successMessage = '';
    this.errorMessage = '';
    this.successMessageKey = '';
    this.errorMessageKey = '';
  }

  saveEmployee(employee: Employee, silent = false): void {
    this.clearMessages();
    if (!employee.name.trim()) {
      this.setErrorMessage('ERROR_EMPLOYEE_NAME_REQUIRED');
      return;
    }

    const request = employee.id
      ? this.employeeApi.updateEmployee(employee)
      : this.employeeApi.createEmployee(employee);

    request.subscribe({
      next: (savedEmployee) => {
        if (!employee.id && savedEmployee.id) {
          this.schedule[String(savedEmployee.id)] = this.schedule.draft ?? this.createEmptyRow();
          delete this.schedule.draft;
        }
        if (!silent) {
          this.setSuccessMessage('SUCCESS_EMPLOYEE_SAVED');
        }
        this.loadEmployees();
      },
      error: () => {
        this.setErrorMessage('ERROR_EMPLOYEE_SAVE');
      }
    });
  }

  createEmployee(): void {
    this.clearMessages();
    if (!this.draftEmployee.name.trim()) {
      this.setErrorMessage('ERROR_EMPLOYEE_NAME_REQUIRED');
      return;
    }

    const payload: Employee = {
      name: this.draftEmployee.name.trim(),
      rate: this.asNumber(this.draftEmployee.rate)
    };

    this.schedule.draft = [...this.draftHours];
    this.employeeApi.createEmployee(payload).subscribe({
      next: (savedEmployee) => {
        if (savedEmployee.id) {
          this.schedule[String(savedEmployee.id)] = this.schedule.draft ?? this.createEmptyRow();
        }
        delete this.schedule.draft;
        this.resetDraft();
        this.setSuccessMessage('SUCCESS_EMPLOYEE_ADDED');
        this.loadEmployees();
      },
      error: () => {
        delete this.schedule.draft;
        this.setErrorMessage('ERROR_EMPLOYEE_ADD');
      }
    });
  }

  deleteEmployee(employee: Employee): void {
    this.clearMessages();
    if (!employee.id) {
      return;
    }
    this.employeeApi.deleteEmployee(employee.id).subscribe({
      next: () => {
        delete this.schedule[String(employee.id)];
        Object.values(this.scheduleHistory).forEach((periodSchedule) => {
          delete periodSchedule[String(employee.id)];
        });
        this.setSuccessMessage('SUCCESS_EMPLOYEE_REMOVED');
        this.loadEmployees();
      },
      error: () => {
        this.setErrorMessage('ERROR_EMPLOYEE_REMOVE');
      }
    });
  }

  onLogoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      this.logoDataUrl = typeof reader.result === 'string' ? reader.result : '';
      this.persistSchedule();
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  clearLogo(): void {
    this.logoDataUrl = '';
    this.persistSchedule();
  }

  persistSchedule(): void {
    this.storeScheduleForPeriod(this.period, this.startDate, this.schedule);
    this.pruneScheduleHistory();

    try {
      localStorage.setItem(
        'wage-tool-schedule',
        JSON.stringify({
          companyName: this.companyName,
          startDate: this.startDate,
          period: this.period,
          logoDataUrl: this.logoDataUrl,
          scheduleHistory: this.scheduleHistory
        })
      );
    } catch {
      this.setErrorMessage('ERROR_EMPLOYEE_SAVE');
    }
  }

  private createPdfExport(autoPrint = false): { doc: jsPDF; filename: string } {
    const locale = this.translate.currentLang === 'es' ? 'es-SV' : 'en-US';
    const currencyFormatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    const numberFormatter = new Intl.NumberFormat(locale, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    });
    const filename = this.buildPdfFilename();
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'letter' });
    const pageWidth = doc.internal.pageSize.getWidth();

    (doc as unknown as { setProperties?: (properties: { title?: string; subject?: string }) => void }).setProperties?.({
      title: filename.replace(/\.pdf$/i, ''),
      subject: this.translate.instant('PRINT_SUBTITLE')
    });
    if (autoPrint) {
      (doc as unknown as { autoPrint?: (options?: { variant?: string }) => void }).autoPrint?.({ variant: 'non-conform' });
    }

    doc.setFillColor(255, 242, 247);
    doc.roundedRect(24, 24, pageWidth - 48, 94, 22, 22, 'F');

    if (this.logoDataUrl) {
      try {
        const imageProperties = (doc as unknown as {
          getImageProperties?: (imageData: string) => { width: number; height: number; fileType?: string };
        }).getImageProperties?.(this.logoDataUrl);
        const boxX = 36;
        const boxY = 34;
        const boxWidth = 58;
        const boxHeight = 58;
        const imageWidth = imageProperties?.width ?? boxWidth;
        const imageHeight = imageProperties?.height ?? boxHeight;
        const scale = Math.min(boxWidth / imageWidth, boxHeight / imageHeight);
        const renderWidth = imageWidth * scale;
        const renderHeight = imageHeight * scale;
        const renderX = boxX + (boxWidth - renderWidth) / 2;
        const renderY = boxY + (boxHeight - renderHeight) / 2;
        const format = (imageProperties?.fileType || this.getImageFormat(this.logoDataUrl)).toUpperCase();

        doc.addImage(this.logoDataUrl, format, renderX, renderY, renderWidth, renderHeight, undefined, 'FAST');
      } catch {
        doc.setFontSize(10);
        doc.text(this.translate.instant('LOGO_PLACEHOLDER'), 48, 64, { align: 'center' });
      }
    } else {
      doc.setDrawColor(191, 221, 224);
      doc.roundedRect(36, 34, 58, 58, 12, 12, 'S');
      doc.setFontSize(10);
      doc.setTextColor(101, 116, 139);
      doc.text(this.translate.instant('LOGO_PLACEHOLDER'), 65, 57, { align: 'center', maxWidth: 44 });
    }

    doc.setTextColor(123, 137, 168);
    doc.setFontSize(9);
    doc.text('quincena.app', 112, 48);
    doc.setTextColor(79, 100, 132);
    doc.setFontSize(22);
    doc.text(this.companyName, 112, 72);
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(11);
    doc.text(this.translate.instant('PRINT_SUBTITLE'), 112, 92);
    doc.text(`${this.translate.instant('START_DATE')}: ${this.formatDateForPrint(this.startDate, locale)}`, pageWidth - 36, 56, {
      align: 'right'
    });
    doc.text(this.currentPeriodRangeLabel, pageWidth - 36, 76, { align: 'right' });
    doc.text(this.periodLabel, pageWidth - 36, 94, { align: 'right' });

    const head = [[
      this.translate.instant('EMPLOYEE_NAME'),
      this.translate.instant('RATE'),
      ...this.dayColumns.map((day) => day.shortLabel),
      this.translate.instant('TOTAL_HOURS'),
      this.translate.instant('ESTIMATED_PAY')
    ]];

    const body = this.employees.map((employee) => {
      const hours = this.dayColumns.map((_, dayIndex) => this.formatHoursForOutput(this.getHours(employee.id, dayIndex), numberFormatter));
      return [
        employee.name,
        currencyFormatter.format(employee.rate),
        ...hours,
        this.formatTotalHoursForOutput(employee.id, numberFormatter),
        this.formatPayForOutput(employee, currencyFormatter)
      ];
    });

    autoTable(doc, {
      head,
      body,
      startY: 136,
      theme: 'grid',
      styles: {
        fontSize: 9,
        cellPadding: 6,
        textColor: [51, 65, 85],
        lineColor: [219, 228, 240],
        lineWidth: 0.6
      },
      headStyles: {
        fillColor: [248, 251, 255],
        textColor: [91, 107, 135],
        fontStyle: 'bold'
      },
      alternateRowStyles: {
        fillColor: [252, 253, 255]
      },
      columnStyles: {
        0: { cellWidth: 130 },
        1: { cellWidth: 64 }
      },
      margin: { left: 24, right: 24, bottom: 24 }
    });
    return { doc, filename };
  }

  private ensureScheduleShape(): void {
    const totalDays = this.getPeriodLength();
    const activeIds = new Set(this.employees.map((employee) => String(employee.id)));

    if (!this.employeesLoaded) {
      return;
    }

    Object.keys(this.schedule)
      .filter((key) => !activeIds.has(key))
      .filter((key) => key !== 'draft')
      .forEach((key) => delete this.schedule[key]);

    this.employees.forEach((employee) => {
      const key = String(employee.id);
      const existing = this.schedule[key] ?? [];
      this.schedule[key] = Array.from({ length: totalDays }, (_, index) => existing[index] ?? 0);
    });

    this.removeUnknownEmployeesFromHistory(activeIds);
  }

  private createEmptyRow(): number[] {
    return Array.from({ length: this.getPeriodLength() }, () => 0);
  }

  private loadEmployees(): void {
    this.employeeApi.getEmployees().subscribe({
      next: (employees) => {
        this.employees = employees;
        this.employeesLoaded = true;
        this.ensureScheduleShape();
        this.persistSchedule();
      },
      error: () => {
        this.setErrorMessage('ERROR_EMPLOYEE_LOAD');
      }
    });
  }

  private resetDraft(): void {
    this.draftEmployee = { name: '', rate: 0 };
    this.draftHours = this.createEmptyRow();
  }

  private restoreState(): void {
    const raw = localStorage.getItem('wage-tool-schedule');
    this.startDate = this.toDateInputValue(new Date());
    if (!raw) {
      return;
    }

    try {
      const parsed = JSON.parse(raw) as {
        companyName?: string;
        period?: PeriodType;
        logoDataUrl?: string;
        schedule?: Record<string, number[]>;
        scheduleHistory?: Record<string, Record<string, number[]>>;
      };

      this.companyName = parsed.companyName || this.companyName;
      this.period = parsed.period || this.period;
      this.logoDataUrl = parsed.logoDataUrl || '';
      this.scheduleHistory = this.normalizeScheduleHistory(parsed.scheduleHistory);

      if (!parsed.scheduleHistory && parsed.schedule) {
        const legacyKey = this.buildPeriodKey(this.period, this.startDate);
        this.scheduleHistory[legacyKey] = this.cloneSchedule(parsed.schedule);
      }
    } catch {
      this.scheduleHistory = {};
    }
  }

  private normalizeScheduleHistory(
    scheduleHistory: Record<string, Record<string, number[]>> | undefined
  ): Record<string, Record<string, number[]>> {
    if (!scheduleHistory || typeof scheduleHistory !== 'object') {
      return {};
    }

    return Object.entries(scheduleHistory).reduce<Record<string, Record<string, number[]>>>((history, [periodKey, schedule]) => {
      if (!schedule || typeof schedule !== 'object') {
        return history;
      }

      history[periodKey] = this.cloneSchedule(schedule);
      return history;
    }, {});
  }

  private toDateInputValue(date: Date): string {
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }

  private parseDateInput(dateValue: string): Date {
    const [year, month, day] = dateValue.split('-').map(Number);
    return new Date(year, (month || 1) - 1, day || 1);
  }

  private getStartOfWeek(date: Date): Date {
    const normalized = new Date(date);
    const day = normalized.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    normalized.setDate(normalized.getDate() + diff);
    normalized.setHours(0, 0, 0, 0);
    return normalized;
  }

  private getMonthStart(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), 1);
  }

  private getPeriodLength(period: PeriodType = this.period): number {
    return period === 'weekly' ? 7 : 14;
  }

  private getPeriodStartDate(dateValue = this.startDate, period: PeriodType = this.period): Date {
    const weekStart = this.getStartOfWeek(this.parseDateInput(dateValue));
    if (period === 'weekly') {
      return weekStart;
    }

    const anchor = this.getStartOfWeek(new Date(2024, 0, 1));
    const diffInWeeks = Math.floor((weekStart.getTime() - anchor.getTime()) / (7 * 24 * 60 * 60 * 1000));
    if (Math.abs(diffInWeeks % 2) === 1) {
      weekStart.setDate(weekStart.getDate() - 7);
    }
    return weekStart;
  }

  private buildPeriodKey(period: PeriodType, dateValue: string): string {
    return `${period}:${this.toDateInputValue(this.getPeriodStartDate(dateValue, period))}`;
  }

  private cloneSchedule(schedule: Record<string, number[]>): Record<string, number[]> {
    return Object.entries(schedule).reduce<Record<string, number[]>>((clone, [key, hours]) => {
      clone[key] = Array.isArray(hours)
        ? hours.map((value) => {
            const normalized = Number(value);
            return Number.isFinite(normalized) ? normalized : 0;
          })
        : [];
      return clone;
    }, {});
  }

  private commitCurrentSchedule(): void {
    if (!this.currentPeriodKey) {
      return;
    }

    this.storeScheduleForPeriod(this.period, this.startDate, this.schedule);
  }

  private loadScheduleForPeriod(period: PeriodType, dateValue: string): Record<string, number[]> {
    if (!this.isCacheablePeriod(period, dateValue)) {
      return {};
    }

    const directKey = this.buildPeriodKey(period, dateValue);
    const directSchedule = this.scheduleHistory[directKey];
    if (directSchedule) {
      return this.cloneSchedule(directSchedule);
    }

    if (period === 'weekly') {
      return this.loadWeeklyScheduleFromBiweekly(dateValue);
    }

    return this.composeBiweeklySchedule(dateValue);
  }

  private storeScheduleForPeriod(period: PeriodType, dateValue: string, schedule: Record<string, number[]>): void {
    if (!this.isCacheablePeriod(period, dateValue)) {
      delete this.scheduleHistory[this.buildPeriodKey(period, dateValue)];
      return;
    }

    const normalized = this.normalizeScheduleRows(schedule, this.getPeriodLength(period));
    this.scheduleHistory[this.buildPeriodKey(period, dateValue)] = normalized;

    if (period === 'weekly') {
      this.syncBiweeklyFromWeekly(dateValue, normalized);
      return;
    }

    this.syncWeeklyFromBiweekly(dateValue, normalized);
  }

  private normalizeScheduleRows(schedule: Record<string, number[]>, totalDays: number): Record<string, number[]> {
    return Object.entries(schedule).reduce<Record<string, number[]>>((normalized, [key, hours]) => {
      normalized[key] = Array.from({ length: totalDays }, (_, index) => {
        const value = Array.isArray(hours) ? Number(hours[index]) : 0;
        return Number.isFinite(value) ? value : 0;
      });
      return normalized;
    }, {});
  }

  private writeScheduleHistory(period: PeriodType, dateValue: string, schedule: Record<string, number[]>): void {
    const key = this.buildPeriodKey(period, dateValue);
    if (!this.isCacheablePeriod(period, dateValue)) {
      delete this.scheduleHistory[key];
      return;
    }

    this.scheduleHistory[key] = this.normalizeScheduleRows(schedule, this.getPeriodLength(period));
  }

  private loadWeeklyScheduleFromBiweekly(dateValue: string): Record<string, number[]> {
    const biweeklyStart = this.getPeriodStartDate(dateValue, 'biweekly');
    const biweeklyKey = this.buildPeriodKey('biweekly', this.toDateInputValue(biweeklyStart));
    const biweeklySchedule = this.scheduleHistory[biweeklyKey];
    if (!biweeklySchedule) {
      return {};
    }

    const weeklyStart = this.getPeriodStartDate(dateValue, 'weekly');
    const weekIndex = weeklyStart.getTime() === biweeklyStart.getTime() ? 0 : 1;
    return this.extractWeeklySchedule(biweeklySchedule, weekIndex);
  }

  private composeBiweeklySchedule(dateValue: string): Record<string, number[]> {
    const biweeklyStart = this.getPeriodStartDate(dateValue, 'biweekly');
    const firstWeekDate = this.toDateInputValue(biweeklyStart);
    const secondWeekDate = this.toDateInputValue(this.addDays(biweeklyStart, 7));
    const firstWeek = this.scheduleHistory[this.buildPeriodKey('weekly', firstWeekDate)] ?? {};
    const secondWeek = this.scheduleHistory[this.buildPeriodKey('weekly', secondWeekDate)] ?? {};
    return this.combineWeeklySchedules(firstWeek, secondWeek);
  }

  private syncWeeklyFromBiweekly(dateValue: string, biweeklySchedule: Record<string, number[]>): void {
    const biweeklyStart = this.getPeriodStartDate(dateValue, 'biweekly');
    const firstWeekDate = this.toDateInputValue(biweeklyStart);
    const secondWeekDate = this.toDateInputValue(this.addDays(biweeklyStart, 7));
    this.writeScheduleHistory('weekly', firstWeekDate, this.extractWeeklySchedule(biweeklySchedule, 0));
    this.writeScheduleHistory('weekly', secondWeekDate, this.extractWeeklySchedule(biweeklySchedule, 1));
  }

  private syncBiweeklyFromWeekly(dateValue: string, weeklySchedule: Record<string, number[]>): void {
    const weeklyStart = this.getPeriodStartDate(dateValue, 'weekly');
    const biweeklyStart = this.getPeriodStartDate(dateValue, 'biweekly');
    const firstWeekDate = this.toDateInputValue(biweeklyStart);
    const secondWeekDate = this.toDateInputValue(this.addDays(biweeklyStart, 7));
    const firstWeekKey = this.buildPeriodKey('weekly', firstWeekDate);
    const secondWeekKey = this.buildPeriodKey('weekly', secondWeekDate);

    const firstWeek = this.cloneSchedule(this.scheduleHistory[firstWeekKey] ?? {});
    const secondWeek = this.cloneSchedule(this.scheduleHistory[secondWeekKey] ?? {});

    if (weeklyStart.getTime() === biweeklyStart.getTime()) {
      this.writeScheduleHistory('weekly', firstWeekDate, weeklySchedule);
    } else {
      this.writeScheduleHistory('weekly', secondWeekDate, weeklySchedule);
    }

    const mergedFirstWeek = this.scheduleHistory[firstWeekKey] ?? firstWeek;
    const mergedSecondWeek = this.scheduleHistory[secondWeekKey] ?? secondWeek;
    this.writeScheduleHistory('biweekly', firstWeekDate, this.combineWeeklySchedules(mergedFirstWeek, mergedSecondWeek));
  }

  private extractWeeklySchedule(schedule: Record<string, number[]>, weekIndex: number): Record<string, number[]> {
    const startOffset = weekIndex * 7;
    return Object.entries(schedule).reduce<Record<string, number[]>>((weeklySchedule, [key, hours]) => {
      weeklySchedule[key] = Array.from({ length: 7 }, (_, index) => {
        const value = Number(hours[startOffset + index]);
        return Number.isFinite(value) ? value : 0;
      });
      return weeklySchedule;
    }, {});
  }

  private combineWeeklySchedules(
    firstWeek: Record<string, number[]>,
    secondWeek: Record<string, number[]>
  ): Record<string, number[]> {
    const employeeKeys = new Set([...Object.keys(firstWeek), ...Object.keys(secondWeek)]);
    return Array.from(employeeKeys).reduce<Record<string, number[]>>((combined, key) => {
      const first = Array.isArray(firstWeek[key]) ? firstWeek[key] : [];
      const second = Array.isArray(secondWeek[key]) ? secondWeek[key] : [];
      combined[key] = Array.from({ length: 14 }, (_, index) => {
        const source = index < 7 ? first[index] : second[index - 7];
        const value = Number(source);
        return Number.isFinite(value) ? value : 0;
      });
      return combined;
    }, {});
  }

  private addDays(date: Date, days: number): Date {
    const next = new Date(date);
    next.setDate(next.getDate() + days);
    return next;
  }

  private pruneScheduleHistory(): void {
    this.pruneHistoryForPeriod('weekly');
    this.pruneHistoryForPeriod('biweekly');
  }

  private pruneHistoryForPeriod(period: PeriodType): void {
    Object.keys(this.scheduleHistory)
      .filter((key) => key.startsWith(`${period}:`))
      .filter((key) => !this.isCacheableHistoryKey(key))
      .forEach((key) => delete this.scheduleHistory[key]);
  }

  private getHistoryKeyTime(key: string): number {
    const [, dateValue = '1970-01-01'] = key.split(':');
    return this.parseDateInput(dateValue).getTime();
  }

  private isCacheableHistoryKey(key: string): boolean {
    const [period, dateValue] = key.split(':');
    if (!dateValue || (period !== 'weekly' && period !== 'biweekly')) {
      return false;
    }

    return this.isCacheablePeriod(period, dateValue);
  }

  private isCacheablePeriod(period: PeriodType, dateValue: string): boolean {
    const currentStart = this.getPeriodStartDate(this.toDateInputValue(new Date()), period);
    const periodStart = this.getPeriodStartDate(dateValue, period);
    const distance = this.getPeriodDistance(currentStart, periodStart, period);
    return distance >= 0 && distance < this.getCachePeriodLimit(period);
  }

  private getPeriodDistance(referenceStart: Date, candidateStart: Date, period: PeriodType): number {
    const periodDays = this.getPeriodLength(period);
    const diffInDays = Math.floor((referenceStart.getTime() - candidateStart.getTime()) / (24 * 60 * 60 * 1000));
    return Math.floor(diffInDays / periodDays);
  }

  private getCachePeriodLimit(period: PeriodType): number {
    return period === 'weekly' ? 6 : 3;
  }

  private removeUnknownEmployeesFromHistory(activeIds: Set<string>): void {
    Object.values(this.scheduleHistory).forEach((periodSchedule) => {
      Object.keys(periodSchedule)
        .filter((key) => !activeIds.has(key))
        .forEach((key) => delete periodSchedule[key]);
    });
  }

  private formatDateForPrint(dateValue: string, locale: string): string {
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    }).format(this.parseDateInput(dateValue));
  }

  private get periodLabel(): string {
    return this.translate.instant(this.period === 'weekly' ? 'WEEKLY' : 'BIWEEKLY');
  }

  private get calendarLocale(): string {
    return this.translate.currentLang === 'es' ? 'es-SV' : 'en-US';
  }

  private formatHoursForOutput(hours: number | null, formatter: Intl.NumberFormat): string {
    const normalized = hours ?? 0;
    return normalized > 0 ? formatter.format(normalized) : '';
  }

  private formatTotalHoursForOutput(employeeId: number | undefined, formatter: Intl.NumberFormat): string {
    const total = this.getRowTotal(employeeId);
    return total > 0 ? formatter.format(total) : '';
  }

  private formatPayForOutput(employee: Employee, formatter: Intl.NumberFormat): string {
    const pay = this.getRowPay(employee);
    return pay > 0 ? formatter.format(pay) : '';
  }

  private buildPdfFilename(): string {
    const date = this.getPeriodStartDate();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const year = String(date.getFullYear());
    const businessName = this.slugifyFilePart(this.companyName);
    const suffix = this.translate.instant('FILE_SUFFIX_WAGES');
    return `${month}-${day}-${year}-${businessName}-${this.slugifyFilePart(suffix)}.pdf`;
  }

  private getImageFormat(dataUrl: string): string {
    if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) {
      return 'JPEG';
    }
    if (dataUrl.startsWith('data:image/webp')) {
      return 'WEBP';
    }
    return 'PNG';
  }

  private slugifyFilePart(value: string): string {
    const normalized = value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    return normalized || 'MiQuincena';
  }

  private setSuccessMessage(key: string): void {
    this.successMessageKey = key;
    this.successMessage = this.translate.instant(key);
  }

  private setErrorMessage(key: string): void {
    this.errorMessageKey = key;
    this.errorMessage = this.translate.instant(key);
  }

  private refreshMessages(): void {
    this.successMessage = this.successMessageKey ? this.translate.instant(this.successMessageKey) : '';
    this.errorMessage = this.errorMessageKey ? this.translate.instant(this.errorMessageKey) : '';
  }
}
