import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import {
    Container, Grid, Card, CardContent, Typography, Button,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper,
    TextField, Chip, Box, Pagination, LinearProgress, Checkbox, Snackbar, Alert,
    Select, MenuItem, Tabs, Tab, IconButton, Link
} from '@mui/material';
import { PlayArrow, Stop, Download, VerifiedUser, WhatsApp, Email, Language } from '@mui/icons-material';
import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title } from 'chart.js';
import { Bar, Pie } from 'react-chartjs-2';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title);

function App() {
    const [stats, setStats] = useState(null);
    const [leads, setLeads] = useState([]);
    const [businessLeads, setBusinessLeads] = useState([]);
    const [businessPage, setBusinessPage] = useState(1);
    const [businessTotalPages, setBusinessTotalPages] = useState(1);
    const [businessTotal, setBusinessTotal] = useState(0);
    const [tab, setTab] = useState(0);
    const [limit, setLimit] = useState(50);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const debounceRef = useRef(null);
    const [loading, setLoading] = useState(false);
    const [scraperStatus, setScraperStatus] = useState('stopped');
    const [selectedLeads, setSelectedLeads] = useState([]);

    // Snackbar State
    const [toast, setToast] = useState({ open: false, message: '', severity: 'info' });

    const handleCloseToast = () => setToast({ ...toast, open: false });

    // Business Fetch (paginated)
    const fetchBusinessLeads = async () => {
        try {
            const res = await axios.get(`/api/business?page=${businessPage}&limit=25&search=${debouncedSearch}`);
            setBusinessLeads(res.data.data);
            setBusinessTotalPages(res.data.totalPages);
            setBusinessTotal(res.data.total);
        } catch (err) { console.error(err); }
    };

    const startBusinessScan = async () => {
        if (!search) return setToast({ open: true, message: 'Type a query first (e.g., Clinica Dental Bogota)', severity: 'warning' });
        try {
            await axios.post('/api/business/scan', { query: search, limit: limit });
            setToast({ open: true, message: `Business Scanner Started (Limit: ${limit})! Check console.`, severity: 'success' });
            setScraperStatus('running');
        } catch (e) {
            setToast({ open: true, message: e.response?.data?.message || 'Error', severity: 'error' });
        }
    };


    const fetchStats = async () => {
        try {
            const res = await axios.get('/api/stats');
            setStats(res.data);
            if (res.data.isScraping) setScraperStatus('running');
            else setScraperStatus('stopped');
        } catch (err) { console.error(err); }
    };

    const fetchLeads = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`/api/leads?page=${page}&limit=25&search=${debouncedSearch}`);
            setLeads(res.data.data);
            setTotalPages(res.data.totalPages);
        } catch (err) { console.error(err); }
        setLoading(false);
    };

    const updateStatus = async (id, newStatus) => {
        try {
            await axios.put(`/api/leads/${id}`, { interaction_status: newStatus });
            setLeads(leads.map(l => l.id === id ? { ...l, interaction_status: newStatus } : l));
            setToast({ open: true, message: 'Status updated', severity: 'success' });
        } catch (e) {
            const msg = e.response ? `Error ${e.response.status}: ${e.response.data?.message || e.message}` : e.message;
            setToast({ open: true, message: `Failed: ${msg}`, severity: 'error' });
        }
    };

    const toggleScraper = async () => {
        const action = scraperStatus === 'running' ? 'stop' : 'start';
        try {
            await axios.post('/api/scan', { action });
            setScraperStatus(action === 'start' ? 'running' : 'stopped');
            setTimeout(fetchStats, 2000);
        } catch (err) {
            setToast({ open: true, message: 'Error toggling scraper', severity: 'error' });
        }
    };

    const startAudit = async () => {
        if (selectedLeads.length === 0) return;
        try {
            await axios.post('/api/leads/score', { leadIds: selectedLeads });
            setToast({ open: true, message: 'Audit started! The robot will verify profiles now.', severity: 'success' });
            setSelectedLeads([]);
            setScraperStatus('running');
        } catch (err) {
            setToast({ open: true, message: "Error starting audit: " + (err.response?.data?.message || err.message), severity: 'error' });
        }
    };

    const handleSelect = (id) => {
        if (selectedLeads.includes(id)) {
            setSelectedLeads(selectedLeads.filter(sid => sid !== id));
        } else {
            setSelectedLeads([...selectedLeads, id]);
        }
    };

    const handleSelectAll = (event) => {
        if (event.target.checked) {
            const allIds = leads.map(l => l.id);
            setSelectedLeads([...new Set([...selectedLeads, ...allIds])]);
        } else {
            const pageIds = leads.map(l => l.id);
            setSelectedLeads(selectedLeads.filter(id => !pageIds.includes(id)));
        }
    };

    // Debounce search: wait 500ms after user stops typing
    useEffect(() => {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => {
            setDebouncedSearch(search);
        }, 500);
        return () => clearTimeout(debounceRef.current);
    }, [search]);

    // Fetch data when debounced search, page, or tab changes
    useEffect(() => {
        fetchStats();
        if (tab === 0) fetchLeads();
        if (tab === 1) fetchBusinessLeads();
    }, [page, businessPage, debouncedSearch, tab]);

    // Polling interval (independent of typing)
    useEffect(() => {
        const interval = setInterval(() => {
            fetchStats();
            if (tab === 1) fetchBusinessLeads();
        }, 5000);
        return () => clearInterval(interval);
    }, [tab]);

    // Chart Data Wrappers
    const nicheChartData = stats ? {
        labels: stats.byNiche.map(d => d.niche),
        datasets: [{
            label: 'Leads by Niche',
            data: stats.byNiche.map(d => d.count),
            backgroundColor: 'rgba(54, 162, 235, 0.6)'
        }]
    } : null;

    const locChartData = stats ? {
        labels: stats.byLocation.map(d => d.location),
        datasets: [{
            label: 'Leads by Location',
            data: stats.byLocation.map(d => d.count),
            backgroundColor: 'rgba(255, 99, 132, 0.6)'
        }]
    } : null;

    const STATUS_OPTIONS = [
        'Conectar', // Renamed from No Enviado
        'Pendiente Aceptación',
        'Aceptado',
        'Mensaje Enviado',
        'Interesado',
        'Cliente', // New
        'Rechazado'
    ];

    const getStatusColor = (status) => {
        switch (status) {
            case 'Cliente': return 'success';
            case 'Interesado': return 'primary';
            case 'Aceptado': return 'info';
            case 'Mensaje Enviado': return 'secondary';
            case 'Rechazado': return 'error';
            default: return 'default';
        }
    };

    return (
        <Container maxWidth="xl" sx={{ mt: 4, mb: 4 }}>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={4}>
                <Typography variant="h4" component="h1" gutterBottom>
                    🚀 LMS - Lead Management System
                </Typography>
                <Box>
                    <Button
                        variant="contained"
                        color={scraperStatus === 'running' ? "error" : "success"}
                        startIcon={scraperStatus === 'running' ? <Stop /> : <PlayArrow />}
                        onClick={tab === 0 ? toggleScraper : startBusinessScan}
                        sx={{ mr: 2 }}
                        disabled={scraperStatus === 'running' && stats?.isScraping}
                    >
                        {scraperStatus === 'running' ? 'BUSY' : (tab === 0 ? 'START LINKEDIN' : 'SCAN BUSINESS')}
                    </Button>

                    {tab === 0 && (
                        <Button
                            variant="contained"
                            color="secondary"
                            startIcon={<VerifiedUser />}
                            onClick={startAudit}
                            disabled={selectedLeads.length === 0 || scraperStatus === 'running'}
                            sx={{ mr: 2 }}
                        >
                            AUDIT & SCORE ({selectedLeads.length})
                        </Button>
                    )}

                    <Button variant="outlined" startIcon={<Download />} href={tab === 0 ? "http://localhost:3000/api/leads/export" : "http://localhost:3000/api/business/export"} target="_blank">
                        Export CSV
                    </Button>
                </Box>
            </Box>

            {/* STATS CARDS */}
            <Grid container spacing={3} mb={4}>
                <Grid item xs={12} md={4}>
                    <Card>
                        <CardContent>
                            <Typography color="textSecondary" gutterBottom>Total Leads</Typography>
                            <Typography variant="h3">{stats?.totalLeads || 0}</Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid item xs={12} md={4}>
                    <Card>
                        <CardContent>
                            <Typography color="textSecondary" gutterBottom>Queries Run</Typography>
                            <Typography variant="h3">{stats?.queriesRun || 0}</Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid item xs={12} md={4}>
                    <Card>
                        <CardContent>
                            <Typography color="textSecondary" gutterBottom>System Status</Typography>
                            <Typography variant="h5" color={scraperStatus === 'running' ? 'success.main' : 'textSecondary'}>
                                {scraperStatus.toUpperCase()}
                            </Typography>
                            {scraperStatus === 'running' && <LinearProgress sx={{ mt: 1 }} />}
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>

            {/* CHARTS */}
            <Grid container spacing={3} mb={4}>
                <Grid item xs={12} md={6}>
                    <Paper sx={{ p: 2 }}>
                        <Typography variant="h6" gutterBottom>Top Niches</Typography>
                        {nicheChartData && <Bar data={nicheChartData} />}
                    </Paper>
                </Grid>
                <Grid item xs={12} md={6}>
                    <Paper sx={{ p: 2 }}>
                        <Typography variant="h6" gutterBottom>Top Locations</Typography>
                        {locChartData && <Bar data={locChartData} />}
                    </Paper>
                </Grid>
            </Grid>

            {/* TABS NAVIGATION */}
            <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}>
                <Tabs value={tab} onChange={(e, v) => setTab(v)}>
                    <Tab label="LinkedIn Profiles" />
                    <Tab label="Business Contacts (Web)" />
                </Tabs>
            </Box>

            {/* DATA TABLE */}
            <Paper sx={{ width: '100%', overflow: 'hidden', p: 2 }}>
                <Box mb={2} display="flex" justifyContent="space-between" gap={2}>
                    <Box display="flex" alignItems="center" gap={2}>
                        <Typography variant="h6" sx={{ alignSelf: 'center' }}>
                            {tab === 0 ? 'Lead Explorer' : 'Business Explorer'}
                        </Typography>
                        {tab === 1 && (
                            <Chip
                                label={`${businessTotal} Registros`}
                                color="primary"
                                size="small"
                                variant="outlined"
                            />
                        )}
                    </Box>

                    <Box display="flex" gap={2} flexGrow={1} justifyContent="flex-end">
                        {tab === 1 && (
                            <TextField
                                size="small"
                                label="Limit"
                                type="number"
                                variant="outlined"
                                value={limit}
                                onChange={(e) => setLimit(Number(e.target.value))}
                                sx={{ width: 100 }}
                            />
                        )}
                        <TextField
                            size="small"
                            label={tab === 0 ? "Search Profiles..." : "Search Query (e.g. Dentists in Miami)..."}
                            variant="outlined"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Type to filter or scan..."
                            sx={{ width: 300 }}
                        />
                    </Box>
                </Box>

                {tab === 0 ? (
                    // LINKEDIN TABLE
                    <>
                        <TableContainer sx={{ maxHeight: 600 }}>
                            <Table stickyHeader aria-label="sticky table" size="small">
                                <TableHead>
                                    <TableRow>
                                        <TableCell padding="checkbox">
                                            <Checkbox
                                                checked={leads.length > 0 && leads.every(l => selectedLeads.includes(l.id))}
                                                indeterminate={leads.some(l => selectedLeads.includes(l.id)) && !leads.every(l => selectedLeads.includes(l.id))}
                                                onChange={handleSelectAll}
                                            />
                                        </TableCell>
                                        <TableCell>Name</TableCell>
                                        <TableCell>Title</TableCell>
                                        <TableCell>Niche</TableCell>
                                        <TableCell>Location</TableCell>
                                        <TableCell>Score</TableCell>
                                        <TableCell>Status</TableCell>
                                        <TableCell>Action</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {leads.map((lead) => (
                                        <TableRow hover role="checkbox" tabIndex={-1} key={lead.id} selected={selectedLeads.includes(lead.id)}>
                                            <TableCell padding="checkbox">
                                                <Checkbox
                                                    checked={selectedLeads.includes(lead.id)}
                                                    onChange={() => handleSelect(lead.id)}
                                                />
                                            </TableCell>
                                            <TableCell>{lead.name}</TableCell>
                                            <TableCell>{lead.title}</TableCell>
                                            <TableCell><Chip label={lead.niche || 'Unknown'} size="small" /></TableCell>
                                            <TableCell>{lead.location}</TableCell>
                                            <TableCell>
                                                <Chip
                                                    label={lead.score + '%'}
                                                    color={lead.score > 50 ? "success" : (lead.score > 0 ? "warning" : "default")}
                                                    size="small"
                                                    variant="outlined"
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <Select
                                                    value={lead.interaction_status || 'Conectar'}
                                                    onChange={(e) => updateStatus(lead.id, e.target.value)}
                                                    size="small"
                                                    variant="standard"
                                                    sx={{
                                                        fontSize: '0.875rem',
                                                        minWidth: 120,
                                                        '&:before': { borderBottom: '1px dotted rgba(0,0,0,0.2) !important' },
                                                        '&:after': { borderBottom: '1px dotted rgba(0,0,0,0.4) !important' },
                                                        '&:hover:not(.Mui-disabled):before': { borderBottom: '1px dotted rgba(0,0,0,0.4) !important' }
                                                    }}
                                                >
                                                    {STATUS_OPTIONS.map(opt => (
                                                        <MenuItem key={opt} value={opt}>{opt}</MenuItem>
                                                    ))}
                                                </Select>
                                            </TableCell>
                                            <TableCell>
                                                <Button size="small" href={lead.url} target="_blank">LinkedIn</Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                        <Pagination
                            count={totalPages}
                            page={page}
                            onChange={(e, val) => setPage(val)}
                            sx={{ mt: 2, display: 'flex', justifyContent: 'center' }}
                        />
                    </>
                ) : (
                    // BUSINESS TABLE
                    <>
                        <TableContainer sx={{ maxHeight: 600 }}>
                            <Table stickyHeader aria-label="business table" size="small">
                                <TableHead>
                                    <TableRow>
                                        <TableCell>Business Name</TableCell>
                                        <TableCell>Website</TableCell>
                                        <TableCell>Phone / Mobile</TableCell>
                                        <TableCell>WhatsApp</TableCell>
                                        <TableCell>Email</TableCell>
                                        <TableCell>Source Query</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {businessLeads.map((lead) => (
                                        <TableRow hover key={lead.id}>
                                            <TableCell>{lead.name}</TableCell>
                                            <TableCell>
                                                <IconButton href={lead.url} target="_blank" size="small">
                                                    <Language color="primary" />
                                                </IconButton>
                                            </TableCell>
                                            <TableCell>{lead.phone || '-'}</TableCell>
                                            <TableCell>
                                                {lead.whatsapp ? (
                                                    <Button size="small" startIcon={<WhatsApp />} href={lead.whatsapp} target="_blank" color="success">
                                                        Chat
                                                    </Button>
                                                ) : '-'}
                                            </TableCell>
                                            <TableCell>
                                                {lead.email ? (
                                                    <Button size="small" startIcon={<Email />} href={`mailto:${lead.email}`}>
                                                        Email
                                                    </Button>
                                                ) : '-'}
                                            </TableCell>
                                            <TableCell>
                                                <Chip label={lead.source_query} size="small" />
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                    {businessLeads.length === 0 && (
                                        <TableRow>
                                            <TableCell colSpan={6} align="center">
                                                <Typography sx={{ py: 3 }} color="textSecondary">
                                                    No business leads found yet. Use the Search Bar above and click <b>SCAN BUSINESS</b>.
                                                </Typography>
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </TableContainer>
                        <Pagination
                            count={businessTotalPages}
                            page={businessPage}
                            onChange={(e, val) => setBusinessPage(val)}
                            sx={{ mt: 2, display: 'flex', justifyContent: 'center' }}
                        />
                    </>
                )}
            </Paper>

            {/* SNACKBAR NOTIFICATIONS */}
            <Snackbar open={toast.open} autoHideDuration={6000} onClose={handleCloseToast}>
                <Alert onClose={handleCloseToast} severity={toast.severity} sx={{ width: '100%' }}>
                    {toast.message}
                </Alert>
            </Snackbar>

        </Container>
    );
}

export default App;
