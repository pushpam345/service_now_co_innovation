import { useMemo } from 'react';
import { Building2, ClipboardList } from 'lucide-react';
import PageHeading from '../../components/common/PageHeading';
import Notice from '../../components/common/Notice';
import { adminDirectoryUnavailable, getDemoDepartments } from '../../services/adminService';

export default function ManageDepartments() {
  const unavailable = adminDirectoryUnavailable();
  const departments = useMemo(() => unavailable ? [] : getDemoDepartments(), [unavailable]);

  return (
    <>
      <PageHeading eyebrow="SUPPORT STRUCTURE" title="Departments and workload." description="View department routing keys and current open-request counts. Changes to department records require an authorized backend endpoint." />
      {unavailable && <Notice kind="info">The backend does not currently expose a documented administrator department-management endpoint. No department changes can be made from this screen.</Notice>}
      {!unavailable && <Notice kind="info">Prototype directory · read-only. Open counts are derived from the tickets in this browser.</Notice>}
      {!unavailable && <div className="ops-department-grid">
        {departments.map((department) => (
          <article className="ops-department-card" key={department.key}>
            <span className="ops-department-card__icon"><Building2 size={19} /></span>
            <p className="eyebrow">{department.key.replace(/_/g, ' ')}</p>
            <h2>{department.name}</h2>
            <p>{department.category}</p>
            <div className="ops-department-card__count"><ClipboardList size={15} /><span><strong>{department.openTickets}</strong> open requests</span></div>
          </article>
        ))}
      </div>}
    </>
  );
}
