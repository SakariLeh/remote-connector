import { Component, inject } from '@angular/core';
import { NgClass } from '@angular/common';
import { ToastService, type ToastType } from '../../../services/toast-service';

@Component({
  selector: 'app-toast-container',
  imports: [NgClass],
  templateUrl: './toast-container.html',
})
export class ToastContainer {
  protected readonly toastService = inject(ToastService);

  protected readonly toastStyles: Record<ToastType, { message: string; icon: string }> = {
    success: {
      message: 'border-green-200 bg-green-50 text-green-800 dark:border-green-800 dark:bg-gray-800 dark:text-green-400',
      icon: 'bg-green-100 text-green-500 dark:bg-green-800 dark:text-green-200',
    },
    error: {
      message: 'border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-gray-800 dark:text-red-400',
      icon: 'bg-red-100 text-red-500 dark:bg-red-800 dark:text-red-200',
    },
    warning: {
      message: 'border-yellow-200 bg-yellow-50 text-yellow-800 dark:border-yellow-800 dark:bg-gray-800 dark:text-yellow-300',
      icon: 'bg-yellow-100 text-yellow-500 dark:bg-yellow-800 dark:text-yellow-200',
    },
  };
}
