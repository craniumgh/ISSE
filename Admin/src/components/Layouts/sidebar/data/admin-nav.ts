import * as Icons from "../icons";

export const ADMIN_NAV_DATA = [
  {
    label: "OVERVIEW",
    items: [
      {
        title: "Dashboard",
        icon: Icons.HomeIcon,
        url: "/admin/dashboard",
        items: [],
      },
    ],
  },
  {
    label: "ADMISSIONS & COHORTS",
    items: [
      {
        title: "Applications",
        icon: Icons.User,
        url: "/admin/applications",
        items: [],
      },
      {
        title: "Certificates",
        icon: Icons.FourCircle,
        url: "/admin/certificates",
        items: [],
      },
      {
        title: "Partnerships",
        icon: Icons.Authentication,
        url: "/admin/partnerships",
        items: [],
      },
      {
        title: "Contact Inquiries",
        icon: Icons.Alphabet,
        url: "/admin/inquiries",
        items: [],
      },
      {
        title: "Newsletter Subscribers",
        icon: Icons.FourCircle,
        url: "/admin/newsletter",
        items: [],
      },
    ],
  },
  {
    label: "PORTAL SETTINGS",
    items: [
      {
        title: "Site & Social Settings",
        icon: Icons.Table,
        url: "/admin/settings",
        items: [],
      },
      {
        title: "Admin Profile",
        icon: Icons.User,
        url: "/admin/profile",
        items: [],
      },
    ],
  },
];
