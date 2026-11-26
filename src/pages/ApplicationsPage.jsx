import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { useApp } from '../context/AppContext';
import {
  PlusCircle,
  Layers,
  GitFork,
  Shield
} from 'lucide-react';

export function ApplicationsPage() {
  const { applications, setSelectedAppId } = useApp();
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Applications"
        subtitle="Manage connected distributed systems, inspect service inventories, and launch isolated resilience testing sessions."
        breadcrumbs={[
          { label: 'Platform', to: '/dashboard' },
          { label: 'Applications' }
        ]}
        actions={
          <Link to="/applications/new">
            <Button variant="primary" size="sm" icon={PlusCircle}>
              + Add Application
            </Button>
          </Link>
        }
      />

      {/* Safety Notice Banner */}
      <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Shield className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>
            FaultLens establishes strict network isolation per application. Fault simulations are prevented from escaping designated Docker bridges.
          </span>
        </div>
        <span className="text-[10px] font-mono text-emerald-600 hidden sm:inline">Isolation Enforced</span>
      </div>

      {/* Applications Table */}
      <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 text-[11px]">
                <th className="py-3 px-4 font-semibold">Application</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Services</th>
                <th className="py-3 px-4 font-semibold">Last Experiment</th>
                <th className="py-3 px-4 font-semibold">Last Updated</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {applications.map((app) => (
                <tr
                  key={app.id}
                  className="hover:bg-stone-50 transition-colors group"
                >
                  <td className="py-4 px-4 font-sans">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-orange-50 border border-orange-200 flex items-center justify-center text-brand-primary shrink-0">
                        <Layers className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-semibold text-stone-800 group-hover:text-brand-primary transition-colors truncate">
                          {app.name}
                        </h4>
                        <p className="text-[11px] text-stone-400 font-mono truncate">{app.environment}</p>
                      </div>
                    </div>
                  </td>

                  <td className="py-4 px-4">
                    <Badge variant={app.statusType || 'healthy'} size="sm">
                      {app.status}
                    </Badge>
                  </td>

                  <td className="py-4 px-4 text-stone-700">
                    <span className="font-semibold">{app.servicesCount}</span> services
                    <span className="text-stone-400 block text-[10px]">{app.dependenciesCount} dependencies</span>
                  </td>

                  <td className="py-4 px-4 text-stone-700">
                    {app.lastExperiment ? (
                      <div>
                        <span className="font-sans font-medium text-stone-800 block truncate max-w-[180px]">
                          {app.lastExperiment.name}
                        </span>
                        <span className="text-stone-400 text-[10px] block">{app.lastExperiment.time}</span>
                      </div>
                    ) : (
                      <span className="text-stone-400 italic">None yet</span>
                    )}
                  </td>

                  <td className="py-4 px-4 text-stone-500 text-[11px]">
                    {app.lastUpdated}
                  </td>

                  <td className="py-4 px-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => {
                          setSelectedAppId(app.id);
                          navigate(`/applications/${app.id}/graph`);
                        }}
                        className="p-1.5 rounded-lg bg-stone-50 hover:bg-teal-50 border border-stone-200 text-stone-500 hover:text-brand-teal transition-colors"
                        title="View Dependency Graph"
                      >
                        <GitFork className="w-3.5 h-3.5 rotate-90" />
                      </button>

                      <button
                        onClick={() => {
                          setSelectedAppId(app.id);
                          navigate(`/applications/${app.id}`);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-sans font-medium transition-colors"
                      >
                        Open
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
