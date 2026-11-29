import React, { useState, useEffect } from 'react';
import { DatabaseService } from '../../services/ipcService';

const ConnectionActivityLog = ({ accountId, title = "Connection Activity" }) => {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (accountId) {
      fetchActivities();
    }
  }, [accountId]);

  const fetchActivities = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const data = await DatabaseService.getConnectionActivity(accountId, 20);
      setActivities(data || []);
    } catch (err) {
      console.error('Error fetching connection activities:', err);
      setError('Failed to load connection activity');
    } finally {
      setLoading(false);
    }
  };

  const getActivityIcon = (activityType) => {
    return activityType === 'activate' ? (
      <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ) : (
      <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    );
  };

  const getActivityColor = (activityType) => {
    return activityType === 'activate' 
      ? 'bg-green-100 text-green-800' 
      : 'bg-red-100 text-red-800';
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-4">
        <h3 className="text-lg font-semibold mb-4">{title}</h3>
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200 rounded w-1/4 mb-2"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2 mb-2"></div>
          <div className="h-4 bg-gray-200 rounded w-1/3"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-lg shadow p-4">
        <h3 className="text-lg font-semibold mb-4">{title}</h3>
        <div className="text-red-600 text-sm">{error}</div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow p-4">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-semibold">{title}</h3>
        <button
          onClick={fetchActivities}
          className="text-blue-600 hover:text-blue-800 text-sm"
        >
          Refresh
        </button>
      </div>

      {activities.length === 0 ? (
        <div className="text-gray-500 text-sm py-4">
          No connection activity recorded yet.
        </div>
      ) : (
        <div className="space-y-3 max-h-64 md:max-h-80 lg:max-h-96 xl:max-h-[32rem] overflow-y-auto">
          {activities.map((activity) => (
            <div key={activity.activity_id} className="flex items-start space-x-3 p-3 bg-gray-50 rounded-md">
              <div className="flex-shrink-0 mt-0.5">
                {getActivityIcon(activity.activity_type)}
              </div>
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-2 mb-1">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getActivityColor(activity.activity_type)}`}>
                    {activity.activity_type === 'activate' ? 'Connected' : 'Disconnected'}
                  </span>
                  <span className="text-xs text-gray-500">
                    {formatDate(activity.activity_date)}
                  </span>
                </div>
                
                {activity.reason && (
                  <div className="text-sm text-gray-700 mb-1">
                    <span className="font-medium">Reason:</span> {activity.reason}
                  </div>
                )}
                
                {activity.notes && (
                  <div className="text-sm text-gray-600">
                    <span className="font-medium">Notes:</span> {activity.notes}
                  </div>
                )}
                
                <div className="text-xs text-gray-500 mt-1">
                  State: {activity.previous_state} → {activity.new_state}
                  {activity.performed_by && (
                    <span className="ml-2">by {activity.performed_by}</span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ConnectionActivityLog;