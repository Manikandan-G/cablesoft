// Shared date formatting utility for report views and exports
export const formatDate = (dateString) => {
  if (!dateString) return "";

  if (dateString.includes("-") && dateString.length === 10) {
    const [year, month, day] = dateString.split("-");
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString();
  }

  return new Date(dateString).toLocaleDateString();
};
