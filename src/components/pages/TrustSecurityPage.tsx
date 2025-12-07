import { useState } from 'react';
import { Shield, Lock, FileCheck, Users, QrCode, Activity, AlertTriangle, CheckCircle } from 'lucide-react';
import { BlockchainExplorer } from '../trust/BlockchainExplorer';
import { SupplierVerificationPanel } from '../trust/SupplierVerificationPanel';
import { InvoiceFraudDetection } from '../trust/InvoiceFraudDetection';
import { AuditTrailViewer } from '../trust/AuditTrailViewer';
import { QRCodeManager } from '../trust/QRCodeManager';

type TrustTab = 'overview' | 'blockchain' | 'suppliers' | 'invoices' | 'audit' | 'qr';

export function TrustSecurityPage() {
  const [activeTab, setActiveTab] = useState<TrustTab>('overview');

  const tabs = [
    { id: 'overview' as TrustTab, label: 'Overview', icon: Shield },
    { id: 'blockchain' as TrustTab, label: 'Blockchain Ledger', icon: Lock },
    { id: 'suppliers' as TrustTab, label: 'Supplier Verification', icon: Users },
    { id: 'invoices' as TrustTab, label: 'Invoice Anti-Fraud', icon: FileCheck },
    { id: 'audit' as TrustTab, label: 'Audit Trail', icon: Activity },
    { id: 'qr' as TrustTab, label: 'QR Supply Chain', icon: QrCode },
  ];

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
            <Shield className="w-8 h-8" />
          </div>
          <div className="flex-1">
            <h1 className="text-2xl font-bold mb-1">Trust & Security</h1>
            <p className="text-blue-100">
              Blockchain-powered transparency, fraud prevention, and supply chain tracking
            </p>
          </div>
          <div className="flex items-center gap-4 bg-white/10 backdrop-blur-sm rounded-xl px-4 py-3">
            <div className="text-center">
              <div className="text-2xl font-bold">✓</div>
              <div className="text-xs text-blue-100">Verified</div>
            </div>
            <div className="w-px h-8 bg-white/20"></div>
            <div className="text-center">
              <div className="text-2xl font-bold">🔒</div>
              <div className="text-xs text-blue-100">Secured</div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white border border-gray-200 rounded-xl p-2">
        <div className="flex gap-2 overflow-x-auto">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <div className="min-h-[600px]">
        {activeTab === 'overview' && <OverviewPanel />}
        {activeTab === 'blockchain' && <BlockchainExplorer />}
        {activeTab === 'suppliers' && <SupplierVerificationPanel />}
        {activeTab === 'invoices' && <InvoiceFraudDetection />}
        {activeTab === 'audit' && <AuditTrailViewer />}
        {activeTab === 'qr' && <QRCodeManager />}
      </div>
    </div>
  );
}

function OverviewPanel() {
  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={Lock}
          label="Blockchain Entries"
          value="1,247"
          trend="+12 today"
          color="blue"
        />
        <StatCard
          icon={Users}
          label="Verified Suppliers"
          value="23"
          trend="8 new this month"
          color="green"
        />
        <StatCard
          icon={FileCheck}
          label="Invoices Scanned"
          value="342"
          trend="3 flagged"
          color="yellow"
        />
        <StatCard
          icon={QrCode}
          label="QR Codes Generated"
          value="156"
          trend="24 active"
          color="purple"
        />
      </div>

      {/* Features Grid */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Blockchain Ledger */}
        <FeatureCard
          icon={Lock}
          title="Mini-Blockchain Ledger"
          description="Immutable logging of all critical transactions"
          features={[
            'SHA-256 hashing untuk setiap entry',
            'Chain verification untuk detect tampering',
            'Automatic timestamping',
            'Permanent audit trail'
          ]}
          status="active"
        />

        {/* Supplier Verification */}
        <FeatureCard
          icon={Users}
          title="Supplier Verification"
          description="AI-powered supplier reputation scoring"
          features={[
            'Delivery reliability tracking',
            'Price consistency analysis',
            'Quality score monitoring',
            'AI-generated insights'
          ]}
          status="active"
        />

        {/* Invoice Anti-Fraud */}
        <FeatureCard
          icon={FileCheck}
          title="Invoice Anti-Fraud"
          description="Detect fake invoices and price manipulation"
          features={[
            'Duplicate detection',
            'Price anomaly detection',
            'Calculation verification',
            'Historical price comparison'
          ]}
          status="active"
        />

        {/* QR Supply Chain */}
        <FeatureCard
          icon={QrCode}
          title="QR Supply Chain Trust"
          description="Track product journey from supplier to customer"
          features={[
            'Smart QR code generation',
            'Supply chain event tracking',
            'Certificate management',
            'Public verification portal'
          ]}
          status="active"
        />
      </div>

      {/* Security Notice */}
      <div className="bg-green-50 border border-green-200 rounded-lg p-6">
        <div className="flex items-start gap-4">
          <CheckCircle className="w-6 h-6 text-green-600 mt-0.5" />
          <div className="flex-1">
            <h3 className="font-semibold text-green-900 mb-2">
              Your Data is Protected
            </h3>
            <p className="text-sm text-green-800 mb-3">
              Nupi.id Trust & Security menggunakan blockchain technology untuk memastikan:
            </p>
            <ul className="text-sm text-green-800 space-y-1">
              <li>• <strong>Immutability:</strong> Data tidak bisa diubah setelah tercatat</li>
              <li>• <strong>Transparency:</strong> Semua perubahan dapat dilacak</li>
              <li>• <strong>Authenticity:</strong> Verifikasi keaslian produk dan dokumen</li>
              <li>• <strong>Accountability:</strong> Audit trail lengkap untuk compliance</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ 
  icon: Icon, 
  label, 
  value, 
  trend, 
  color 
}: { 
  icon: any; 
  label: string; 
  value: string; 
  trend: string; 
  color: string;
}) {
  const colorClasses = {
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
    yellow: 'bg-yellow-100 text-yellow-600',
    purple: 'bg-purple-100 text-purple-600'
  };

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4">
      <div className="flex items-center gap-3 mb-3">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${colorClasses[color as keyof typeof colorClasses]}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div className="flex-1">
          <div className="text-2xl font-bold text-gray-900">{value}</div>
        </div>
      </div>
      <div className="text-sm text-gray-600 font-medium">{label}</div>
      <div className="text-xs text-gray-500 mt-1">{trend}</div>
    </div>
  );
}

function FeatureCard({
  icon: Icon,
  title,
  description,
  features,
  status
}: {
  icon: any;
  title: string;
  description: string;
  features: string[];
  status: 'active' | 'beta' | 'coming';
}) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-6">
      <div className="flex items-start gap-4 mb-4">
        <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
          <Icon className="w-6 h-6 text-blue-600" />
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-semibold text-gray-900">{title}</h3>
            {status === 'active' && (
              <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full">
                Active
              </span>
            )}
          </div>
          <p className="text-sm text-gray-600">{description}</p>
        </div>
      </div>
      <ul className="space-y-2">
        {features.map((feature, idx) => (
          <li key={idx} className="flex items-start gap-2 text-sm text-gray-700">
            <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
            <span>{feature}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default TrustSecurityPage;