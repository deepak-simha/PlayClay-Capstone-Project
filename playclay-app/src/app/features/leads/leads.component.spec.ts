import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/auth/auth.service';
import { LeadsComponent } from './leads.component';

describe('LeadsComponent', () => {
  let fixture: ComponentFixture<LeadsComponent>;
  let httpMock: HttpTestingController;
  let auth: jasmine.SpyObj<AuthService>;

  beforeEach(async () => {
    auth = jasmine.createSpyObj('AuthService', [
      'getUserName',
      'getOrganizationId',
      'getToken',
      'logout',
    ]);
    auth.getUserName.and.returnValue('rep@example.com');
    auth.getOrganizationId.and.returnValue('org-1');
    auth.getToken.and.returnValue('tok');

    await TestBed.configureTestingModule({
      imports: [LeadsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(LeadsComponent);
  });

  afterEach(() => httpMock.verify());

  it('lists leads with mapped fields (R5.AC1)', () => {
    fixture.detectChanges();
    const req = httpMock.expectOne(
      (r) => r.url === environment.playclayLeadsUrl && r.params.get('orgId') === 'org-1',
    );
    req.flush({
      statusCode: 1000,
      statusDescription: 'Success',
      total: 1,
      records: [
        {
          _id: 'L1',
          lead_name: 'Sam Draft',
          company: 'fr',
          email: 'sam@example.com',
          phone: '',
          enquiry_source: 'Email',
          lead_status: 'New',
          owner: [{ owner_name: 'vineeth bejugam' }],
          created_date: '2026-12-15T15:18:33.597Z',
        },
      ],
    });
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('List of Leads');
    expect(text).toContain('1');
    expect(text).toContain('Sam Draft');
    expect(text).toContain('fr');
    expect(text).toContain('sam@example.com');
    expect(text).toContain('Email');
    expect(text).toContain('New');
    expect(text).toContain('vineeth bejugam');
    expect(text).not.toContain('Create Lead');
    expect(text).not.toContain('Upload Leads');
  });

  it('shows empty message when API returns no records (R7.AC1)', () => {
    fixture.detectChanges();
    httpMock.expectOne(() => true).flush({
      statusCode: 1000,
      statusDescription: 'Success',
      records: [],
      total: 0,
    });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'There are no leads to show.',
    );
  });

  it('shows statusDescription on API failure (R7.AC2)', () => {
    fixture.detectChanges();
    httpMock.expectOne(() => true).flush({
      statusCode: 5000,
      statusDescription: 'Leads could not be loaded',
      records: [],
    });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Leads could not be loaded');
    expect(el.querySelectorAll('tbody tr').length).toBe(0);
  });

  it('filters by name and company on the current page (R5.AC4)', () => {
    fixture.detectChanges();
    httpMock.expectOne(() => true).flush({
      statusCode: 1000,
      total: 2,
      records: [
        { _id: '1', lead_name: 'Sam Draft', company: 'Acme' },
        { _id: '2', lead_name: 'Meera Pillai', company: 'CareWell' },
      ],
    });
    fixture.detectChanges();

    const component = fixture.componentInstance;
    component.filterForm.setValue({ name: 'Meera', company: '' });
    component.applyFilters();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Meera Pillai');
    expect(text).not.toContain('Sam Draft');
  });
});
